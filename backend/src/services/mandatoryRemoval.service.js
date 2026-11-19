/**
 * @file mandatoryRemoval.service.js
 * @description An advisor asks to remove a mandatory course from an advising student's term; a coordinator
 * approves or rejects. Only an approved request removes the course (see mandatoryCourses.service.js).
 */

const { mongoose } = require("../models/modelUtils");
const { Course, MandatoryRemovalRequest, Schedule } = require("../models");
const {
  AdvisingWorkflowStatus,
  EnrollmentStatus,
  ExamSitting,
  MandatoryRemovalReason,
  NotificationType,
  RelatedModel,
  RequestStatus,
  ScheduleType,
} = require("../models/enums");
const AppError = require("../utils/AppError");
const { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT } = require("../config/constants");
const { getCurrentTerm } = require("../utils/term");
const { findAdvisingStudent } = require("./academicHistory.service");
const { getMandatoryCourses } = require("./mandatoryCourses.service");
const { assertCoursesUnchanged } = require("./graduationPlanLock.service");
const { notifyCoordinators } = require("./notification.service");

const HOURS_FOR_DEFERRAL = 157;
const MAX_FAILED_FOR_SECOND_MAKEUP = 2;

/** "MATH 301" -> "MATH": courses of one subject can't share a term. */
const subjectOf = (code) => code.match(/^[A-Za-z]+/)?.[0].toUpperCase() ?? code;

/** The id of the advisor currently assigned to the student (advisorHistory entry that hasn't ended), or null. */
const currentAdvisorId = (student) => {
  const advisor = (student.studentProfile?.advisorHistory ?? []).find((entry) => !entry.endedAt)?.advisor;
  return advisor ? String(advisor._id ?? advisor) : null;
};

const notAllowed = (message) => new AppError(message, 400, "REMOVAL_NOT_ALLOWED");

/**
 * Throws REMOVAL_NOT_ALLOWED unless the reason holds for this student and course.
 *
 * @param {Object} target - The course's entry from getMandatoryCourses.
 * @param {Object[]} mandatoryCourses - All of the student's mandatory courses.
 */
const assertReason = async (reason, { student, term, target, mandatoryCourses }) => {
  if (reason === MandatoryRemovalReason.MAKEUP_ELIGIBILITY) {
    if (target.latestStatus !== EnrollmentStatus.FAILED) {
      throw notAllowed("Only a failed course can be eligible for a makeup exam.");
    }
    const sitting = target.attempts.at(-1).result?.sitting;
    if (sitting === ExamSitting.SECOND_MAKEUP) {
      throw notAllowed("The student has already sat both makeup exams for this course.");
    }
    // Everyone gets a first makeup; the second only goes to a student with one or two failed courses.
    if (sitting === ExamSitting.FIRST_MAKEUP) {
      const failed = mandatoryCourses.filter((c) => c.latestStatus === EnrollmentStatus.FAILED).length;
      if (failed < 1 || failed > MAX_FAILED_FOR_SECOND_MAKEUP) {
        throw notAllowed("A second makeup is only available to a student with one or two failed courses.");
      }
    }
    return;
  }

  if (reason === MandatoryRemovalReason.DEFERRAL_OVER_157_HOURS) {
    if ((student.studentProfile.completedCreditHours ?? 0) <= HOURS_FOR_DEFERRAL) {
      throw notAllowed(`The student has not completed more than ${HOURS_FOR_DEFERRAL} credit hours.`);
    }
    return;
  }

  // DEFERRAL_RESTRICTED_PAIR: another mandatory or already-drafted course of the same subject.
  const schedule = await Schedule.findOne({ student: student._id, term: term._id }).select("entries.course").lean();
  const drafted = schedule?.entries?.length
    ? await Course.find({ _id: { $in: schedule.entries.map((e) => e.course) } }).select("code").lean()
    : [];
  const others = [
    ...mandatoryCourses.filter((c) => c.courseId !== target.courseId).map((c) => c.courseCode),
    ...drafted.filter((c) => String(c._id) !== target.courseId).map((c) => c.code),
  ];
  const subject = subjectOf(target.courseCode);
  if (!others.some((code) => subjectOf(code) === subject)) {
    throw notAllowed(`No other ${subject} course is in the student's term, so there is no restricted pair.`);
  }
};

/**
 * An advisor requests removal of a mandatory course.
 *
 * @param {{ _id: any }} actor
 * @param {string} studentId
 * @param {string} courseId
 * @param {{ reason: string, note?: string }} body
 * @returns {Promise<{ id: string, reason: string, status: string }>}
 */
const createRemovalRequest = async (actor, studentId, courseId, { reason, note }) => {
  if (!mongoose.isValidObjectId(courseId)) throw new AppError("Invalid course ID.", 400, "INVALID_COURSE_ID");
  const student = await findAdvisingStudent(studentId); // also checks the student id
  if (currentAdvisorId(student) !== String(actor._id)) {
    throw new AppError(
      "Only the advisor assigned to this student can request removal of their mandatory courses.",
      403,
      "NOT_ASSIGNED_ADVISOR",
    );
  }
  const term = await getCurrentTerm();
  const { mandatoryCourses } = await getMandatoryCourses(student._id);
  const target = mandatoryCourses.find((c) => c.courseId === String(courseId));
  if (!target) throw new AppError("This course is not mandatory for the student.", 404, "COURSE_NOT_MANDATORY");

  if (await MandatoryRemovalRequest.findOne({ student: student._id, term: term._id, course: courseId, status: RequestStatus.PENDING })) {
    throw new AppError("A removal request for this course is already pending.", 409, "REQUEST_ALREADY_PENDING");
  }
  await assertReason(reason, { student, term, target, mandatoryCourses });

  const request = await MandatoryRemovalRequest.create({
    student: student._id,
    term: term._id,
    course: courseId,
    reason,
    note,
    status: RequestStatus.PENDING,
    statusUpdatedAt: new Date(),
    requestedBy: actor._id,
  });
  await notifyCoordinators({
    type: NotificationType.MANDATORY_REMOVAL_ACTION_REQUIRED,
    title: "Mandatory-course removal request requires action",
    message: `A mandatory-course removal request for ${target.courseCode} (${student.fullName}, ${student.studentProfile?.studentId}) requires coordinator approval.`,
    related: { model: RelatedModel.MANDATORY_REMOVAL_REQUEST, id: request._id },
  });
  return { id: String(request._id), reason: request.reason, status: request.status };
};

/**
 * A coordinator approves or rejects a pending removal request.
 *
 * @param {{ _id: any }} actor
 * @param {string} studentId
 * @param {string} requestId
 * @param {"APPROVED"|"REJECTED"} decision
 */
const decideRemovalRequest = async (actor, studentId, requestId, decision, responseNote) => {
  if (!mongoose.isValidObjectId(studentId)) throw new AppError("Invalid student ID.", 400, "INVALID_STUDENT_ID");
  if (!mongoose.isValidObjectId(requestId)) throw new AppError("Invalid request ID.", 400, "INVALID_REQUEST_ID");

  const request = await MandatoryRemovalRequest.findOne({ _id: requestId, student: studentId });
  if (!request) throw new AppError("Removal request not found.", 404, "REQUEST_NOT_FOUND");
  if (request.status !== RequestStatus.PENDING) {
    throw new AppError("This request has already been decided.", 409, "REQUEST_ALREADY_DECIDED");
  }

  if (decision === RequestStatus.APPROVED) {
    // Approval drops the course from an unprocessed draft; a submitted or
    // accepted graduation plan fixes this term's courses, so check first.
    const draft = await Schedule.findOne({
      student: request.student,
      term: request.term,
      scheduleType: ScheduleType.ADVISING,
      workflowStatus: { $ne: AdvisingWorkflowStatus.PROCESSED },
    })
      .select("entries.course")
      .lean();
    if (draft) {
      await assertCoursesUnchanged(
        request.student,
        draft.entries,
        draft.entries.filter((e) => String(e.course) !== String(request.course)),
      );
    }
  }

  request.set({ status: decision, responseNote, decidedBy: actor._id, decidedAt: new Date(), statusUpdatedAt: new Date() });
  await request.save();
  if (decision === RequestStatus.APPROVED) {
    // Also drop it from the student's draft, unless the schedule is already processed.
    await Schedule.updateOne(
      {
        student: request.student,
        term: request.term,
        scheduleType: ScheduleType.ADVISING,
        workflowStatus: { $ne: AdvisingWorkflowStatus.PROCESSED },
      },
      { $pull: { entries: { course: request.course } } },
    );
  }
  return { id: String(request._id), reason: request.reason, status: request.status };
};

const toDate = (value, endOfDay) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new AppError("Invalid date filter.", 400, "INVALID_DATE");
  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(value)) date.setUTCHours(23, 59, 59, 999);
  return date;
};

const toArray = (val) => {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  return String(val).split(",").map((s) => s.trim()).filter(Boolean);
};

/**
 * A coordinator lists the current term's removal requests, newest first.
 *
 * @param {{ q?: string, advisor?: string|string[], status?: string|string[], from?: string, to?: string }} filters
 *   q matches the student's name or GUC ID, the course code, or the requesting advisor's name or email;
 *   from/to bound the submission date (inclusive). A page past the end is clamped to the last one.
 */
const listRemovalRequests = async ({ q, advisor, status, from, to, page, limit } = {}) => {
  const term = await getCurrentTerm();
  const query = { term: term._id };

  const statuses = toArray(status);
  if (statuses.length > 0) {
    for (const s of statuses) {
      if (!Object.values(RequestStatus).includes(s)) {
        throw new AppError("Invalid status filter.", 400, "INVALID_STATUS");
      }
    }
    query.status = statuses.length === 1 ? statuses[0] : { $in: statuses };
  }

  const advisors = toArray(advisor);
  if (advisors.length > 0) {
    for (const a of advisors) {
      if (!mongoose.isValidObjectId(a)) {
        throw new AppError("Invalid advisor ID.", 400, "INVALID_ADVISOR_ID");
      }
    }
    query.requestedBy = advisors.length === 1 ? advisors[0] : { $in: advisors };
  }
  const [start, end] = [toDate(from), toDate(to, true)];
  if (start || end) query.createdAt = { ...(start && { $gte: start }), ...(end && { $lte: end }) };

  let requests = await MandatoryRemovalRequest.find(query)
    .sort({ createdAt: -1 })
    .populate("student", "fullName studentProfile.studentId")
    .populate("course", "code name")
    .populate("requestedBy", "fullName email")
    .populate("decidedBy", "fullName")
    .lean();

  // ponytail: text search runs in memory over the current term's requests; move to a query if that grows large
  const needle = q?.trim().toLowerCase();
  if (needle) {
    requests = requests.filter((r) =>
      [r.student?.fullName, r.student?.studentProfile?.studentId, r.course?.code, r.requestedBy?.fullName, r.requestedBy?.email].some((v) =>
        String(v ?? "").toLowerCase().includes(needle),
      ),
    );
  }
  const pageSize = Math.min(Math.max(Number.parseInt(limit, 10) || DEFAULT_LIMIT, 1), MAX_LIMIT);
  const total = requests.length;
  const pageNumber = Math.min(Math.max(Number.parseInt(page, 10) || DEFAULT_PAGE, 1), Math.max(1, Math.ceil(total / pageSize)));
  requests = requests.slice((pageNumber - 1) * pageSize, pageNumber * pageSize);
  return {
    data: requests.map((r) => ({
      id: String(r._id),
      student: { id: String(r.student._id), fullName: r.student.fullName, studentId: r.student.studentProfile?.studentId ?? null },
      course: { id: String(r.course._id), code: r.course.code, name: r.course.name },
      reason: r.reason,
      note: r.note ?? null,
      status: r.status,
      requestedBy: r.requestedBy ? { id: String(r.requestedBy._id), fullName: r.requestedBy.fullName, email: r.requestedBy.email } : null,
      createdAt: r.createdAt,
      responseNote: r.responseNote ?? null,
      decidedBy: r.decidedBy?.fullName ?? null,
      decidedAt: r.decidedAt ?? null,
    })),
    meta: { page: pageNumber, limit: pageSize, total },
  };
};

module.exports = { createRemovalRequest, decideRemovalRequest, listRemovalRequests };
