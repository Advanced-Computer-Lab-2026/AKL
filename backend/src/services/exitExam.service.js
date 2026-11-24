/**
 * @file exitExam.service.js
 * @description Exit-exam requests (Reqs 108, 109, 115). An advisor may request an exit exam for the one
 * remaining failed course of an advising student that can't be repeated before graduation; the student
 * may have other failed courses, which must then be placed in the plan (Reqs 103, 107: "the only
 * unassigned failed course"). The coordinator approves or rejects it with a note. One exit exam per student: at most one request
 * is pending or approved at a time, so a new request is possible only after a rejection, and only
 * for another failed course: a rejected course must be placed in a term (Req 109). An approved
 * exit exam covers that course in the graduation plan (it takes no term), and the course is removed
 * from the student's draft plan.
 */

const { Course, ExitExamRequest, GraduationPlan, User } = require("../models");
const { findAdvisingStudent } = require("./academicHistory.service");
const {
  GraduationPlanStatus,
  RequestStatus,
  Role,
  StudentType,
} = require("../models/enums");
const AppError = require("../utils/AppError");
const { DEFAULT_LIMIT, DEFAULT_PAGE } = require("../config/constants");
const { getCurrentTerm } = require("../utils/term");
const {
  PREREQ_STATE,
  findAssignedStudent,
  loadPlanView,
  notifySafely,
  requireActiveAdvisor,
  toExitExam,
} = require("./graduationPlan.service");
const {
  emitExitExamActionRequiredNotification,
  emitExitExamDecisionNotification,
} = require("./notification.service");

const OPEN_STATUSES = Object.freeze([
  RequestStatus.PENDING,
  RequestStatus.APPROVED,
]);

/**
 * Req 108: where an advising student stands for an exit exam, for the Details tab: their remaining
 * failed courses (not being retaken this term), their latest request, and whether one can be
 * requested now. Any advisor (Req 53) or the coordinator may read it; only the student's own advisor
 * may request.
 *
 * @returns {Promise<{ failedCourses: Object[], request: Object|null, requests: Object[], isMine: boolean, planLocked: boolean }>}
 */
const getStudentExitExam = async (actor, studentId) => {
  const student = await findAdvisingStudent(studentId);
  const current = (student.studentProfile?.advisorHistory ?? []).find(
    (entry) => !entry.endedAt,
  );
  const advisorId = current?.advisor?._id ?? current?.advisor;
  const [view, requests, plan] = await Promise.all([
    loadPlanView(student),
    ExitExamRequest.find({ student: student._id })
      .sort({ createdAt: -1 })
      .populate({ path: "course", select: "code name" })
      .populate({ path: "requestedBy", select: "fullName" })
      .lean(),
    GraduationPlan.exists({
      student: student._id,
      status: {
        $in: [GraduationPlanStatus.SUBMITTED, GraduationPlanStatus.ACCEPTED],
      },
    }),
  ]);
  // Req 109: a rejected course must be placed in a term, so it can't be asked for again.
  const rejected = new Set(
    requests
      .filter((r) => r.status === RequestStatus.REJECTED)
      .map((r) => String(r.course?._id ?? r.course)),
  );
  return {
    failedCourses: view.courses
      .filter((course) => course.history === PREREQ_STATE.FAILED)
      .map(({ courseId, courseCode, name, creditHours }) => ({
        courseId,
        courseCode,
        name,
        creditHours,
        wasRejected: rejected.has(courseId),
      })),
    request: requests[0] ? toExitExam(requests[0]) : null,
    // Every request, newest first.
    requests: requests.map(toExitExam),
    isMine: Boolean(advisorId) && String(advisorId) === String(actor._id),
    planLocked: Boolean(plan),
  };
};

/**
 * Req 108: requests an exit exam for one of the student's remaining failed courses: the one that can't
 * be repeated before graduation (any others need a term in the plan).
 *
 * @param {Object} actor - The signed-in, active advisor (the student's own).
 * @param {string} studentId
 * @param {{ courseId: string, reason: string, explanation: string }} body
 * @throws {AppError} 403 STUDENT_NOT_ASSIGNED / ADVISOR_NOT_ACTIVE; 400 NO_FAILED_COURSE,
 *   NOT_A_FAILED_COURSE; 409 EXIT_EXAM_EXISTS, PLAN_LOCKED.
 */
const requestExitExam = async (
  actor,
  studentId,
  { courseId, reason, explanation },
) => {
  await requireActiveAdvisor(actor);
  const student = await findAssignedStudent(actor, studentId);

  const open = await ExitExamRequest.findOne({
    student: student._id,
    status: { $in: OPEN_STATUSES },
  }).lean();
  if (open) {
    throw new AppError(
      open.status === RequestStatus.APPROVED
        ? "This student already has an approved exit exam. A student gets only one."
        : "This student already has an exit-exam request awaiting the coordinator.",
      409,
      "EXIT_EXAM_EXISTS",
    );
  }
  const plan = await GraduationPlan.findOne({
    student: student._id,
    status: {
      $in: [GraduationPlanStatus.SUBMITTED, GraduationPlanStatus.ACCEPTED],
    },
  }).lean();
  if (plan) {
    throw new AppError(
      "The student's graduation plan is already submitted, so an exit exam can't be requested now.",
      409,
      "PLAN_LOCKED",
    );
  }

  const view = await loadPlanView(student);
  const failed = view.courses.filter(
    (course) => course.history === PREREQ_STATE.FAILED,
  );
  if (failed.length === 0) {
    throw new AppError(
      "This student has no remaining failed course, so an exit exam doesn't apply.",
      400,
      "NO_FAILED_COURSE",
    );
  }
  const course = failed.find((c) => c.courseId === String(courseId));
  if (!course) {
    throw new AppError(
      `An exit exam can only be for one of the student's failed courses: ${failed.map((c) => c.courseCode).join(", ")}.`,
      400,
      "NOT_A_FAILED_COURSE",
    );
  }
  // Req 109: after a rejection the course has to be placed in a valid term instead.
  if (
    await ExitExamRequest.exists({
      student: student._id,
      course: course.courseId,
      status: RequestStatus.REJECTED,
    })
  ) {
    throw new AppError(
      `The exit exam for ${course.courseCode} was rejected, so it needs a term in the graduation plan instead.`,
      409,
      "EXIT_EXAM_REJECTED_FOR_COURSE",
    );
  }

  const term = await getCurrentTerm();
  if (!term)
    throw new AppError(
      "There is no academic term in progress.",
      409,
      "NO_CURRENT_TERM",
    );
  let request;
  try {
    request = await ExitExamRequest.create({
      student: student._id,
      term: term._id,
      course: course.courseId,
      reason,
      explanation,
      statusUpdatedAt: new Date(),
      requestedBy: actor._id,
    });
  } catch (err) {
    // Two requests at once: the unique index keeps only one open.
    if (err?.code === 11000) {
      throw new AppError(
        "This student already has an open exit-exam request.",
        409,
        "EXIT_EXAM_EXISTS",
      );
    }
    throw err;
  }
  await notifySafely(() =>
    emitExitExamActionRequiredNotification({
      student,
      requestId: request._id,
      courseCode: course.courseCode,
    }),
  );
  const populated = await ExitExamRequest.findById(request._id)
    .populate({ path: "course", select: "code name" })
    .populate({ path: "requestedBy", select: "fullName" })
    .lean();
  return { request: toExitExam(populated) };
};

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A request as the coordinator's list shows it. */
const toListRow = (request) => ({
  ...toExitExam(request),
  student: request.student
    ? {
        id: String(request.student._id),
        fullName: request.student.fullName,
        studentId: request.student.studentProfile?.studentId ?? null,
        major: request.student.studentProfile?.major ?? null,
        currentSemester:
          request.student.studentProfile?.currentSemester ?? null,
      }
    : null,
  requestedBy: request.requestedBy
    ? {
        id: String(request.requestedBy._id),
        fullName: request.requestedBy.fullName,
        email: request.requestedBy.email,
      }
    : null,
  decidedBy: request.decidedBy
    ? { fullName: request.decidedBy.fullName }
    : null,
});

const populateRow = (query) =>
  query
    .populate({
      path: "student",
      select:
        "fullName studentProfile.studentId studentProfile.major studentProfile.currentSemester",
    })
    .populate({ path: "course", select: "code name" })
    .populate({ path: "requestedBy", select: "fullName email" })
    .populate({ path: "decidedBy", select: "fullName" });

/**
 * Req 109: every exit-exam request, for the coordinator. Pending first, then newest first.
 *
 * @param {Object} query
 * @param {string} [query.q] - Part of a student's ID or name, a course code, or the advisor's name.
 * @param {string[]} [query.status] - PENDING | APPROVED | REJECTED.
 */
const listExitExamRequests = async ({
  q,
  status,
  page = DEFAULT_PAGE,
  limit = DEFAULT_LIMIT,
} = {}) => {
  const filter = {};
  if (status?.length) filter.status = { $in: status };
  if (q) {
    const pattern = new RegExp(escapeRegex(q), "i");
    const users = await User.find({
      $or: [
        { fullName: pattern },
        { email: pattern },
        { "studentProfile.studentId": pattern },
      ],
    })
      .select("_id")
      .lean();
    const courses = await Course.find({ code: pattern }).select("_id").lean();
    const userIds = users.map((u) => u._id);
    filter.$or = [
      { student: { $in: userIds } },
      { requestedBy: { $in: userIds } },
      { course: { $in: courses.map((c) => c._id) } },
    ];
  }
  const [rows, total] = await Promise.all([
    ExitExamRequest.aggregate([
      { $match: filter },
      {
        $addFields: {
          pendingFirst: {
            $cond: [{ $eq: ["$status", RequestStatus.PENDING] }, 0, 1],
          },
        },
      },
      { $sort: { pendingFirst: 1, createdAt: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
      { $project: { _id: 1 } },
    ]),
    ExitExamRequest.countDocuments(filter),
  ]);
  const ids = rows.map((r) => r._id);
  const found = await populateRow(
    ExitExamRequest.find({ _id: { $in: ids } }),
  ).lean();
  const byId = new Map(found.map((r) => [String(r._id), r]));
  return {
    data: ids.map((id) => toListRow(byId.get(String(id)))),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

/**
 * Req 109: approves or rejects a pending request with a note (required to reject). Approval removes
 * the course from the student's draft plan, since the exit exam covers it.
 *
 * @throws {AppError} 404 EXIT_EXAM_NOT_FOUND; 409 EXIT_EXAM_NOT_PENDING; 400 NOTE_REQUIRED.
 */
const decideExitExam = async (actor, id, { outcome, note = "" }) => {
  const request = await ExitExamRequest.findById(id);
  if (!request)
    throw new AppError(
      "No exit-exam request found.",
      404,
      "EXIT_EXAM_NOT_FOUND",
    );
  if (request.status !== RequestStatus.PENDING) {
    throw new AppError(
      "Only a pending exit-exam request can be decided.",
      409,
      "EXIT_EXAM_NOT_PENDING",
    );
  }
  if (outcome === RequestStatus.REJECTED && !note.trim()) {
    throw new AppError(
      "Say why when rejecting an exit-exam request.",
      400,
      "NOTE_REQUIRED",
    );
  }
  const now = new Date();
  request.status = outcome;
  request.responseNote = note.trim();
  request.decidedBy = actor._id;
  request.decidedAt = now;
  request.statusUpdatedAt = now;
  await request.save();

  if (outcome === RequestStatus.APPROVED) {
    await GraduationPlan.updateOne(
      { student: request.student, status: GraduationPlanStatus.DRAFT },
      { $pull: { assignments: { course: request.course } } },
    );
  }
  const populated = await populateRow(
    ExitExamRequest.findById(request._id),
  ).lean();
  await notifySafely(() =>
    emitExitExamDecisionNotification({
      studentId: request.student,
      decision: outcome,
      requestId: request._id,
      courseCode: populated.course?.code,
    }),
  );
  return { request: toListRow(populated) };
};

/**
 * Req 115: the advising student's own exit-exam requests, newest first, with the coordinator's response.
 *
 * @throws {AppError} 403 FORBIDDEN for a normal student.
 */
const getMyExitExams = async (actor) => {
  if (
    actor.role !== Role.STUDENT ||
    actor.studentProfile?.studentType !== StudentType.ADVISING
  ) {
    throw new AppError(
      "Exit-exam requests are only available to advising students.",
      403,
      "FORBIDDEN",
    );
  }
  const requests = await ExitExamRequest.find({ student: actor._id })
    .sort({ createdAt: -1 })
    .populate({ path: "course", select: "code name" })
    .populate({ path: "requestedBy", select: "fullName" })
    .lean();
  return { requests: requests.map(toExitExam) };
};

module.exports = {
  getStudentExitExam,
  requestExitExam,
  listExitExamRequests,
  decideExitExam,
  getMyExitExams,
};
