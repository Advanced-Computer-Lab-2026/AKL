/**
 * @file mandatoryRemoval.service.js
 * @description An advisor asks to remove a mandatory course from an advising student's term; a coordinator
 * approves or rejects. Only an approved request removes the course (see mandatoryCourses.service.js).
 */

const { mongoose } = require("../models/modelUtils");
const { Course, CourseEnrollment, MandatoryRemovalRequest, Schedule } = require("../models");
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
const { findEligibleOfferings } = require("./eligibleCourses.service");
const { getMandatoryCourses } = require("./mandatoryCourses.service");
const { assertCoursesUnchanged } = require("./graduationPlanLock.service");
const { notifyCoordinators } = require("./notification.service");

const HOURS_FOR_DEFERRAL = 157;
const MAX_FAILED_FOR_SECOND_MAKEUP = 2;

/** Restricted-pair deferral applies only to CS, Math, or Physics courses. */
const RESTRICTED_SUBJECT_BY_PREFIX = Object.freeze({
  CSEN: "CS",
  CS: "CS",
  MATH: "MATH",
  PHYS: "PHYS",
});
const SUBJECT_LABEL = Object.freeze({
  CS: "CS",
  MATH: "Math",
  PHYS: "Physics",
});

/** "CSEN 301" -> "CS", "MATH 301" -> "MATH", "PHYS 101" -> "PHYS", other prefixes -> null. */
const restrictedSubjectOf = (code) => {
  const prefix = String(code ?? "").match(/^[A-Za-z]+/)?.[0]?.toUpperCase() ?? "";
  return RESTRICTED_SUBJECT_BY_PREFIX[prefix] ?? null;
};

/** The id of the advisor currently assigned to the student (advisorHistory entry that hasn't ended), or null. */
const currentAdvisorId = (student) => {
  const advisor = (student.studentProfile?.advisorHistory ?? []).find((entry) => !entry.endedAt)?.advisor;
  return advisor ? String(advisor._id ?? advisor) : null;
};

const notAllowed = (message) => new AppError(message, 400, "REMOVAL_NOT_ALLOWED");

/**
 * Counts unpassed failed courses for second-makeup eligibility (1 or 2 failed courses).
 * Falls back to `mandatoryCourses` when disconnected (e.g. unit tests) and never undercounts
 * if another failed course already received an approved removal request earlier this term.
 */
const countFailedCourses = async (student, mandatoryCourses) => {
  const mandatoryFailed = mandatoryCourses.filter((c) => c.latestStatus === EnrollmentStatus.FAILED).length;
  if (mongoose.connection.readyState !== 1) return mandatoryFailed;
  const enrollments = await CourseEnrollment.find({ student: student._id }).select("course status").lean();
  const cleared = new Set(
    enrollments
      .filter((e) => e.status === EnrollmentStatus.PASSED || e.status === EnrollmentStatus.IN_PROGRESS)
      .map((e) => String(e.course)),
  );
  const failedIds = new Set(
    enrollments
      .filter((e) => e.status === EnrollmentStatus.FAILED && !cleared.has(String(e.course)))
      .map((e) => String(e.course)),
  );
  return Math.max(mandatoryFailed, failedIds.size);
};

/** Evaluates makeup eligibility for one mandatory course. */
const evaluateMakeupEligibility = (target, failedCount) => {
  if (target.latestStatus !== EnrollmentStatus.FAILED) {
    return { allowed: false, hint: "Only a failed course can be eligible for a makeup exam." };
  }
  const sitting = target.attempts?.at(-1)?.result?.sitting ?? null;
  if (sitting === ExamSitting.SECOND_MAKEUP) {
    return { allowed: false, hint: "The student has already sat both makeup exams for this course." };
  }
  if (sitting === ExamSitting.FIRST_MAKEUP) {
    if (failedCount < 1 || failedCount > MAX_FAILED_FOR_SECOND_MAKEUP) {
      return { allowed: false, hint: "A second makeup is only available to a student with one or two failed courses." };
    }
    return {
      allowed: true,
      hint: `Eligible for a second makeup exam (${failedCount} failed ${failedCount === 1 ? "course" : "courses"}).`,
    };
  }
  return { allowed: true, hint: "Eligible for a first makeup exam." };
};

/** Evaluates >157 completed credit hours deferral eligibility. */
const evaluateHoursDeferral = (student) => {
  const hours = student.studentProfile?.completedCreditHours ?? 0;
  if (hours <= HOURS_FOR_DEFERRAL) {
    return {
      allowed: false,
      hint: `The student has completed ${hours} credit hours (must be more than ${HOURS_FOR_DEFERRAL}).`,
    };
  }
  return {
    allowed: true,
    hint: `Eligible for deferral (${hours} completed credit hours > ${HOURS_FOR_DEFERRAL}).`,
  };
};

/** Evaluates restricted CS / Math / Physics pair deferral against other courses in the student's term. */
const evaluateRestrictedPairFromPool = (target, termPool) => {
  const subject = restrictedSubjectOf(target.courseCode);
  if (!subject) {
    return {
      allowed: false,
      hint: "Restricted-pair deferral applies only to CS, Math, or Physics courses.",
    };
  }
  const label = SUBJECT_LABEL[subject];
  const matches = [
    ...new Set(
      termPool
        .filter((item) => item.courseId !== target.courseId && restrictedSubjectOf(item.code) === subject)
        .map((item) => item.code),
    ),
  ].sort((a, b) => a.localeCompare(b));
  if (matches.length === 0) {
    return {
      allowed: false,
      hint: `No other ${label} course is in the student's term, so there is no restricted pair.`,
    };
  }
  return {
    allowed: true,
    hint: `Forms a restricted ${label} pair this term with ${matches.join(", ")}.`,
  };
};

/** Loads drafted courses in the student's current-term schedule. */
const loadDraftedTermCourses = async (student, term) => {
  if (!term) return [];
  const schedule = await Schedule.findOne({ student: student._id, term: term._id }).select("entries.course").lean();
  if (!schedule?.entries?.length) return [];
  const courses = await Course.find({ _id: { $in: schedule.entries.map((e) => e.course) } }).select("code").lean();
  return courses.map((c) => ({ courseId: String(c._id), code: c.code }));
};

/** Loads eligible offerings in the student's current term when profile + term metadata are present. */
const loadEligibleTermCourses = async (student, term) => {
  if (!term?.season || !student.studentProfile?.major || !student.studentProfile?.currentSemester) {
    return [];
  }
  const offerings = await findEligibleOfferings(student, term);
  return offerings.map(({ course }) => ({ courseId: String(course._id), code: course.code }));
};

/**
 * Throws REMOVAL_NOT_ALLOWED unless the reason holds for this student and course.
 *
 * @param {Object} target - The course's entry from getMandatoryCourses.
 * @param {Object[]} mandatoryCourses - All of the student's mandatory courses.
 */
const assertReason = async (reason, { student, term, target, mandatoryCourses }) => {
  if (reason === MandatoryRemovalReason.MAKEUP_ELIGIBILITY) {
    const failedCount = await countFailedCourses(student, mandatoryCourses);
    const check = evaluateMakeupEligibility(target, failedCount);
    if (!check.allowed) throw notAllowed(check.hint);
    return;
  }

  if (reason === MandatoryRemovalReason.DEFERRAL_OVER_157_HOURS) {
    if ((student.studentProfile?.completedCreditHours ?? 0) <= HOURS_FOR_DEFERRAL) {
      throw notAllowed(`The student has not completed more than ${HOURS_FOR_DEFERRAL} credit hours.`);
    }
    return;
  }

  // DEFERRAL_RESTRICTED_PAIR: CS, Math, or Physics course paired with another mandatory,
  // already-drafted, or current-term eligible course of the same restricted subject.
  const subject = restrictedSubjectOf(target.courseCode);
  if (!subject) {
    throw notAllowed("Restricted-pair deferral applies only to CS, Math, or Physics courses.");
  }
  const drafted = await loadDraftedTermCourses(student, term);
  const basePool = [
    ...mandatoryCourses.map((c) => ({ courseId: c.courseId, code: c.courseCode })),
    ...drafted,
  ];
  let check = evaluateRestrictedPairFromPool(target, basePool);
  if (!check.allowed) {
    const eligible = await loadEligibleTermCourses(student, term);
    if (eligible.length > 0) {
      check = evaluateRestrictedPairFromPool(target, [...basePool, ...eligible]);
    }
  }
  if (!check.allowed) throw notAllowed(check.hint);
};

/**
 * Returns the student's mandatory courses enriched with per-reason removal eligibility
 * so the advisor UI can pre-select valid reasons and explain inapplicable ones.
 */
const getMandatoryCoursesWithEligibility = async (studentId) => {
  const [student, base] = await Promise.all([
    findAdvisingStudent(studentId),
    getMandatoryCourses(studentId),
  ]);
  let term = null;
  try {
    term = await getCurrentTerm();
  } catch (err) {
    if (err.code !== "NO_ACTIVE_TERM") throw err;
  }

  const [failedCount, drafted, eligible] = await Promise.all([
    countFailedCourses(student, base.mandatoryCourses),
    loadDraftedTermCourses(student, term),
    loadEligibleTermCourses(student, term),
  ]);
  const termPool = [
    ...base.mandatoryCourses.map((c) => ({ courseId: c.courseId, code: c.courseCode })),
    ...drafted,
    ...eligible,
  ];
  const hoursCheck = evaluateHoursDeferral(student);

  return {
    ...base,
    completedCreditHours: student.studentProfile?.completedCreditHours ?? 0,
    mandatoryCourses: base.mandatoryCourses.map((course) => ({
      ...course,
      reasonEligibility: {
        [MandatoryRemovalReason.MAKEUP_ELIGIBILITY]: evaluateMakeupEligibility(course, failedCount),
        [MandatoryRemovalReason.DEFERRAL_OVER_157_HOURS]: hoursCheck,
        [MandatoryRemovalReason.DEFERRAL_RESTRICTED_PAIR]: evaluateRestrictedPairFromPool(course, termPool),
      },
    })),
  };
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
    .sort({ createdAt: -1, _id: -1 })
    .populate("student", "fullName studentProfile.studentId")
    .populate("course", "code name")
    .populate("requestedBy", "fullName email")
    .populate("decidedBy", "fullName")
    .lean();

  requests = requests.filter((r) => r.student && r.course);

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

module.exports = {
  createRemovalRequest,
  decideRemovalRequest,
  getMandatoryCoursesWithEligibility,
  listRemovalRequests,
};
