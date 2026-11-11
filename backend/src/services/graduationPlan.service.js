/**
 * @file graduationPlan.service.js
 * @description Reqs 103-106: an advisor's graduation plan for one of their own
 * advising students' LAST term. Every remaining course is placed in the single
 * next term, after which the student graduates.
 *
 * Who is listed: the advisor's advising students from semester 9 up (the
 * curriculum has 10 semesters), so a junior never appears. Creating a plan is
 * always allowed for them; submitting (Req 107) will be blocked until the plan fits.
 *
 * A course can be placed in the next term only when it is offered in that
 * term's season and every prerequisite is already passed (there is no earlier
 * term in the plan). The term's hours must fit the student's standard
 * allowance. Exactly one blocked course that the student previously failed may
 * later be covered by an approved exit exam (Req 108), so it is flagged.
 */

const { GraduationPlan, User } = require("../models");
const { AdvisingStatus, GraduationPlanStatus, Role, Season, StudentType } = require("../models/enums");
const AppError = require("../utils/AppError");
const { DEFAULT_LIMIT, DEFAULT_PAGE } = require("../config/constants");
const { getCurrentTerm } = require("../utils/term");
const { allowance } = require("./extraHoursRules.service");
const { findAdvisingStudent, getAcademicHistory } = require("./academicHistory.service");

/** First semester whose students may get a graduation plan. */
const GRADUATION_MIN_SEMESTER = 9;

/** A student has at most one of these at a time. */
const ACTIVE_STATUSES = Object.freeze(Object.values(GraduationPlanStatus));

const READINESS = Object.freeze({
  READY: "READY",
  EXIT_EXAM_POSSIBLE: "EXIT_EXAM_POSSIBLE",
  NOT_READY: "NOT_READY",
});

const NEXT_SEASON = Object.freeze({
  [Season.WINTER]: Season.SPRING,
  [Season.SPRING]: Season.SUMMER,
  [Season.SUMMER]: Season.WINTER,
});

/**
 * The term after the given one. The academic year runs Winter, Spring, Summer,
 * so only moving on to the next Winter changes it ("2025-2026" -> "2026-2027").
 *
 * @param {{ season: string, academicYear: string }} term
 * @returns {{ season: string, academicYear: string }}
 */
const nextTerm = ({ season, academicYear }) => {
  const next = NEXT_SEASON[season];
  if (next !== Season.WINTER) return { season: next, academicYear };
  const [start, end] = academicYear.split("-").map(Number);
  return { season: next, academicYear: `${start + 1}-${end + 1}` };
};

const sum = (courses) => courses.reduce((total, course) => total + course.creditHours, 0);

/**
 * Pure rules: which remaining courses can go in the next term and whether the
 * student is ready.
 *
 * @param {Object} input
 * @param {Object[]} input.remaining - Remaining courses (academic history shape).
 * @param {Set<string>} input.passedIds - Ids of the passed courses.
 * @param {Set<string>} input.failedIds - Ids of courses the student has failed.
 * @param {string} input.season - The target term's season.
 * @param {number|null} input.allowedHours - The standard allowance, or null if undefined.
 */
const assess = ({ remaining, passedIds, failedIds, season, allowedHours }) => {
  const courses = remaining.map((course) => {
    const problems = [];
    if (!course.offeringSeasons.includes(season)) {
      problems.push({ type: "NOT_OFFERED_IN_SEASON", season });
    }
    const unmet = course.prerequisites.filter((p) => !passedIds.has(p.courseId));
    if (unmet.length > 0) {
      problems.push({ type: "UNMET_PREREQUISITES", courseCodes: unmet.map((p) => p.courseCode) });
    }
    return {
      courseId: course.courseId,
      courseCode: course.courseCode,
      name: course.name,
      creditHours: course.creditHours,
      prerequisites: course.prerequisites.map((p) => p.courseCode),
      previouslyFailed: failedIds.has(course.courseId),
      canPlace: problems.length === 0,
      problems,
    };
  });

  const blocked = courses.filter((course) => !course.canPlace);
  const placeableHours = sum(courses.filter((course) => course.canPlace));
  const overBy = allowedHours === null ? 0 : Math.max(0, placeableHours - allowedHours);

  let status = READINESS.NOT_READY;
  if (blocked.length === 0 && overBy === 0) status = READINESS.READY;
  else if (blocked.length === 1 && blocked[0].previouslyFailed && overBy === 0) {
    status = READINESS.EXIT_EXAM_POSSIBLE;
  }

  return { status, allowedHours, placeableHours, overBy, blockedCount: blocked.length, courses };
};

/** What `selectedIds` achieves against the readiness: hours used and courses still unassigned. */
const checkSelection = (readiness, selectedIds) => {
  const selected = readiness.courses.filter((course) => selectedIds.has(course.courseId));
  const selectedHours = sum(selected);
  return {
    selectedHours,
    allowedHours: readiness.allowedHours,
    overBy: readiness.allowedHours === null ? 0 : Math.max(0, selectedHours - readiness.allowedHours),
    unassignedCourseIds: readiness.courses
      .filter((course) => !selectedIds.has(course.courseId))
      .map((course) => course.courseId),
  };
};

/** The standard allowance of a student, or null where the requirements define none. */
const allowedHoursOf = (profile) => {
  try {
    return allowance(profile).standard;
  } catch (err) {
    if (err.code === "ALLOWANCE_UNDEFINED") return null;
    throw err;
  }
};

/**
 * Loads a student's academic history and assesses the next term.
 *
 * @param {Object} student - Lean advising student (from findAdvisingStudent).
 * @returns {Promise<Object>} `{ targetTerm, ...assess() }`
 */
const loadReadiness = async (student) => {
  const [history, currentTerm] = await Promise.all([getAcademicHistory(student._id), getCurrentTerm()]);
  const target = nextTerm(currentTerm);
  const passedIds = new Set(
    history.completedCourses.filter((c) => c.status === "PASSED").map((c) => c.courseId),
  );
  const failedIds = new Set(
    history.completedCourses.filter((c) => c.status === "FAILED").map((c) => c.courseId),
  );
  return {
    targetTerm: target,
    ...assess({
      remaining: history.remainingCourses,
      passedIds,
      failedIds,
      season: target.season,
      allowedHours: allowedHoursOf(student.studentProfile),
    }),
  };
};

const toReadinessSummary = (readiness) => ({
  status: readiness.status,
  targetTerm: readiness.targetTerm,
  allowedHours: readiness.allowedHours,
  placeableHours: readiness.placeableHours,
  overBy: readiness.overBy,
  blockedCount: readiness.blockedCount,
});

const toPlan = (plan, readiness) => ({
  id: String(plan._id),
  studentId: String(plan.student),
  status: plan.status,
  targetTerm: { season: plan.targetSeason, academicYear: plan.targetAcademicYear },
  courseIds: plan.courses.map(String),
  createdAt: plan.createdAt,
  updatedAt: plan.updatedAt,
  check: checkSelection(readiness, new Set(plan.courses.map(String))),
});

/** An advisor sees their own plans in any status; a coordinator only plans that were submitted. */
const canSeePlan = (actor, plan) =>
  actor.role === Role.ADVISOR
    ? String(plan.createdBy) === String(actor._id)
    : plan.status !== GraduationPlanStatus.DRAFT;

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The signed-in advisor's own advising students who may get a graduation plan (semester 9 and up), each with
 * their readiness and the plan the requester can see.
 *
 * @param {Object} actor - The signed-in advisor.
 * @param {{ q?: string, page?: number, limit?: number }} query
 * @returns {Promise<{ data: Object[], meta: Object }>}
 */
const listCandidates = async (actor, { q, page = DEFAULT_PAGE, limit = DEFAULT_LIMIT } = {}) => {
  const filter = {
    role: Role.STUDENT,
    "studentProfile.studentType": StudentType.ADVISING,
    "studentProfile.currentSemester": { $gte: GRADUATION_MIN_SEMESTER },
    // Only the students this advisor currently advises.
    "studentProfile.advisorHistory": { $elemMatch: { advisor: actor._id, endedAt: null } },
  };
  if (q) {
    const pattern = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ fullName: pattern }, { email: pattern }, { "studentProfile.studentId": pattern }];
  }

  const [students, total] = await Promise.all([
    User.find(filter)
      .select("fullName email studentProfile")
      .sort({ fullName: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  const [readiness, plans] = await Promise.all([
    Promise.all(students.map(loadReadiness)),
    GraduationPlan.find({ student: { $in: students.map((s) => s._id) }, status: { $in: ACTIVE_STATUSES } }).lean(),
  ]);

  const data = students.map((student, index) => {
    const plan = plans.find((p) => String(p.student) === String(student._id) && canSeePlan(actor, p));
    return {
      id: String(student._id),
      fullName: student.fullName,
      email: student.email,
      studentId: student.studentProfile.studentId,
      major: student.studentProfile.major,
      currentSemester: student.studentProfile.currentSemester,
      readiness: toReadinessSummary(readiness[index]),
      plan: plan ? { id: String(plan._id), status: plan.status } : null,
    };
  });

  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
};

/**
 * The plan of one student that the requester may see, with the readiness check.
 *
 * @returns {Promise<{ plan: Object|null, readiness: Object }>}
 */
const getStudentPlan = async (actor, studentId) => {
  const student = await findAssignedStudent(actor, studentId);
  const [readiness, plans] = await Promise.all([
    loadReadiness(student),
    GraduationPlan.find({ student: student._id, status: { $in: ACTIVE_STATUSES } }).lean(),
  ]);
  const plan = plans.find((p) => canSeePlan(actor, p));
  return {
    student: {
      id: String(student._id),
      fullName: student.fullName,
      studentId: student.studentProfile.studentId,
      major: student.studentProfile.major,
      currentSemester: student.studentProfile.currentSemester,
    },
    plan: plan ? toPlan(plan, readiness) : null,
    readiness,
  };
};

/** Checks the chosen courses are remaining and placeable; returns them de-duplicated. */
const validateSelection = (readiness, courseIds) => {
  const byId = new Map(readiness.courses.map((course) => [course.courseId, course]));
  const unique = [...new Set(courseIds)];
  for (const id of unique) {
    const course = byId.get(id);
    if (!course) {
      throw new AppError("A selected course is not one of the student's remaining courses.", 400, "COURSE_NOT_REMAINING");
    }
    if (!course.canPlace) {
      throw new AppError(
        `${course.courseCode} cannot be placed in the ${readiness.targetTerm.season.toLowerCase()} term.`,
        400,
        "COURSE_CANNOT_BE_PLACED",
        { courseId: id, problems: course.problems },
      );
    }
  }
  return unique;
};

/** The student, only when the signed-in advisor is their current advisor. */
const findAssignedStudent = async (actor, studentId) => {
  const student = await findAdvisingStudent(studentId);
  // A coordinator reads submitted plans of any student.
  if (actor.role !== Role.ADVISOR) return student;
  const current = (student.studentProfile?.advisorHistory ?? []).find((entry) => !entry.endedAt);
  const advisorId = current?.advisor?._id ?? current?.advisor;
  if (!advisorId || String(advisorId) !== String(actor._id)) {
    throw new AppError("This student is not assigned to you.", 403, "STUDENT_NOT_ASSIGNED");
  }
  return student;
};

const requireActiveAdvisor = async (actor) => {
  const advisor = await User.findById(actor._id).select("advisorProfile.advisingStatus").lean();
  if (advisor?.advisorProfile?.advisingStatus !== AdvisingStatus.ACTIVE) {
    throw new AppError("You are not an active advisor in the advising system.", 403, "ADVISOR_NOT_ACTIVE");
  }
};

/**
 * Req 103/106: creates a private draft plan for the student's next term.
 * Placing too many hours is allowed in a draft; only submitting is blocked.
 *
 * @param {Object} actor - The signed-in, active advisor.
 * @param {string} studentId
 * @param {string[]} [courseIds] - Remaining courses to place now.
 * @returns {Promise<{ plan: Object, readiness: Object }>}
 * @throws {AppError} 403 inactive advisor, 400/404 bad student, 400 NOT_ELIGIBLE_FOR_PLAN,
 *   400 COURSE_NOT_REMAINING / COURSE_CANNOT_BE_PLACED, 409 PLAN_ALREADY_EXISTS.
 */
const createPlan = async (actor, studentId, courseIds = []) => {
  await requireActiveAdvisor(actor);

  const student = await findAssignedStudent(actor, studentId);
  if (student.studentProfile.currentSemester < GRADUATION_MIN_SEMESTER) {
    throw new AppError(
      `Graduation plans are for students in semester ${GRADUATION_MIN_SEMESTER} or later.`,
      400,
      "NOT_ELIGIBLE_FOR_PLAN",
    );
  }

  if (await GraduationPlan.exists({ student: student._id, status: { $in: ACTIVE_STATUSES } })) {
    throw new AppError("This student already has a graduation plan.", 409, "PLAN_ALREADY_EXISTS");
  }

  const readiness = await loadReadiness(student);
  const unique = validateSelection(readiness, courseIds);

  const plan = await GraduationPlan.create({
    student: student._id,
    createdBy: actor._id,
    targetSeason: readiness.targetTerm.season,
    targetAcademicYear: readiness.targetTerm.academicYear,
    courses: unique,
  });

  return { plan: toPlan(plan, readiness), readiness };
};

/**
 * Req 104/106: replaces the courses of the advisor's own draft plan.
 *
 * @throws {AppError} 404 PLAN_NOT_FOUND, 409 PLAN_NOT_EDITABLE (not a draft), plus the
 *   course errors of createPlan.
 */
const updatePlan = async (actor, studentId, courseIds = []) => {
  await requireActiveAdvisor(actor);
  const student = await findAssignedStudent(actor, studentId);
  const plan = await GraduationPlan.findOne({
    student: student._id,
    createdBy: actor._id,
    status: { $in: ACTIVE_STATUSES },
  });
  if (!plan) throw new AppError("No graduation plan found for this student.", 404, "PLAN_NOT_FOUND");
  if (plan.status !== GraduationPlanStatus.DRAFT) {
    throw new AppError("Only a draft plan can be edited.", 409, "PLAN_NOT_EDITABLE");
  }
  const readiness = await loadReadiness(student);
  plan.courses = validateSelection(readiness, courseIds);
  await plan.save();
  return { plan: toPlan(plan, readiness), readiness };
};

/**
 * Req 105: deletes the advisor's own draft plan. A submitted plan cannot be deleted.
 *
 * @throws {AppError} 403 STUDENT_NOT_ASSIGNED, 404 PLAN_NOT_FOUND, 409 PLAN_NOT_DELETABLE.
 */
const deletePlan = async (actor, studentId) => {
  await requireActiveAdvisor(actor);
  const student = await findAssignedStudent(actor, studentId);
  const plan = await GraduationPlan.findOne({
    student: student._id,
    createdBy: actor._id,
    status: { $in: ACTIVE_STATUSES },
  });
  if (!plan) throw new AppError("No graduation plan found for this student.", 404, "PLAN_NOT_FOUND");
  if (plan.status !== GraduationPlanStatus.DRAFT) {
    throw new AppError("Only a draft plan can be deleted.", 409, "PLAN_NOT_DELETABLE");
  }
  await plan.deleteOne();
};

module.exports = {
  GRADUATION_MIN_SEMESTER,
  READINESS,
  nextTerm,
  assess,
  checkSelection,
  listCandidates,
  getStudentPlan,
  createPlan,
  updatePlan,
  deletePlan,
};
