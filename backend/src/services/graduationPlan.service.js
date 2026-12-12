/**
 * @file graduationPlan.service.js
 * @description Reqs 103-107, 113: an advisor's graduation plan for one of
 * their own advising students. The plan shows the term in progress, fixed to
 * the courses of the student's processed schedule, and covers the next Winter,
 * Spring and Summer after it. Every remaining course is assigned to one of
 * those three terms that offers it.
 *
 * A plan can be created, edited or submitted only once the student's schedule
 * for the term in progress is PROCESSED (not a draft, not reopened).
 * Statuses: DRAFT (private), SUBMITTED (read-only, awaiting the coordinator),
 * ACCEPTED (read-only). A rejection returns the plan to DRAFT with the
 * coordinator's decision kept, so it can be fixed and submitted again.
 *
 * Rules agreed with the requirement owner:
 * - A course can go in a plan term when that term offers it: a published
 *   offering for the term (Req 27) or the course's catalogue offering season
 *   (Reqs 19, 54, 103).
 * - Prerequisites: a PASSED or FAILED prerequisite counts as taken (a failed
 *   prerequisite does not block). One the student is taking now counts for the
 *   planned terms. One planned in an earlier plan term counts too. One that
 *   was never taken or was UNATTENDED locks the course.
 * - Hours: each planned term is allowed the student's standard allowance for
 *   the semester they will be in (Req 59). 34 hours is the maximum per term
 *   for everyone (Req 83).
 * - A draft can be saved in any state except with a term above 34 hours (Req 106).
 *   Submitting also needs every remaining course assigned (Req 107).
 */

const termName = require("../utils/termName");
const mongoose = require("mongoose");
const {
  AcademicTerm,
  ActivityLog,
  Course,
  CourseEnrollment,
  CourseOffering,
  ExitExamRequest,
  ExtraHoursRequest,
  GraduationPlan,
  GraduationPlanSubmission,
  Schedule,
  User,
} = require("../models");
const {
  AdvisingStatus,
  AdvisingWorkflowStatus,
  EnrollmentStatus,
  ExtraHoursDecision,
  GraduationPlanStatus,
  GraduationPlanSubmissionStatus,
  PublicationStatus,
  RequestStatus,
  Role,
  ScheduleType,
  Season,
  StudentType,
} = require("../models/enums");
const AppError = require("../utils/AppError");
const { DEFAULT_LIMIT, DEFAULT_PAGE } = require("../config/constants");
const { getCurrentTerm } = require("../utils/term");
const { allowance } = require("./extraHoursRules.service");
const { isOnProbation } = require("../utils/creditHours");
const {
  findAdvisingStudent,
  getAcademicHistory,
} = require("./academicHistory.service");
const { getMandatoryCourses } = require("./mandatoryCourses.service");
const {
  emitGraduationPlanDecisionNotification,
  emitGraduationPlanSubmittedNotification,
} = require("./notification.service");

/** The plan shows every Winter and Spring up to this semester, the usual last one. */
const GRADUATION_LAST_SEMESTER = 10;

/** How many Winter or Spring terms the advisor may add after semester 10. */
const MAX_EXTRA_TERMS = 6;

/** The most hours a term in the plan's last year may hold (Req 83). */
const MAX_TERM_HOURS = 34;

/** The most hours the Summer term of a graduation plan may hold. */
const MAX_SUMMER_HOURS = 12;

/** A student has at most one of these at a time. */
const ACTIVE_STATUSES = Object.freeze(Object.values(GraduationPlanStatus));
/** Plans that fix the term's courses (graduationPlanLock.service.js). */
const LOCKING_STATUSES = Object.freeze([
  GraduationPlanStatus.SUBMITTED,
  GraduationPlanStatus.ACCEPTED,
]);

/** What the student has done with a prerequisite, best first. */
const PREREQ_STATE = Object.freeze({
  PASSED: "PASSED",
  IN_PROGRESS: "IN_PROGRESS",
  FAILED: "FAILED",
  UNATTENDED: "UNATTENDED",
  NONE: "NONE",
});
const STATE_RANK = ["PASSED", "IN_PROGRESS", "FAILED", "UNATTENDED", "NONE"];

const NEXT_SEASON = Object.freeze({
  [Season.WINTER]: Season.SPRING,
  [Season.SPRING]: Season.SUMMER,
  [Season.SUMMER]: Season.WINTER,
});

/**
 * The term after the given one. The academic year runs Winter, Spring, Summer,
 * so only moving on to the next Winter changes it ("2025-2026" -> "2026-2027").
 */
const nextTerm = ({ season, academicYear }) => {
  const next = NEXT_SEASON[season];
  if (next !== Season.WINTER) return { season: next, academicYear };
  const [start, end] = academicYear.split("-").map(Number);
  return { season: next, academicYear: `${start + 1}-${end + 1}` };
};

/**
 * Every term a plan can use, in order: the term in progress, then each Winter,
 * Spring and Summer up to semester 10, then up to MAX_EXTRA_TERMS more Winter
 * or Spring terms (with the Summers between them) the advisor may add.
 */
const candidateTerms = (current, currentSemester) => {
  const terms = [
    { season: current.season, academicYear: current.academicYear },
  ];
  let semester = currentSemester;
  let extra = 0;
  for (;;) {
    const next = nextTerm(terms[terms.length - 1]);
    if (next.season !== Season.SUMMER) {
      semester += 1;
      if (semester > GRADUATION_LAST_SEMESTER) {
        if (extra === MAX_EXTRA_TERMS) break;
        extra += 1;
      }
    }
    terms.push(next);
  }
  return terms;
};

/** "SPRING 2026-2027": one key per plan term. */
const termKey = (term) => `${term.season} ${term.academicYear}`;

/**
 * The semester the student will be in during each plan term. Summer is not a
 * semester of its own, so it keeps the semester before it.
 */
const semestersFor = (terms, currentSemester) => {
  let semester = currentSemester;
  return terms.map((term, index) => {
    if (index > 0 && term.season !== Season.SUMMER) semester += 1;
    return semester;
  });
};

/** The standard allowance for a semester, or null where the requirements define none. */
const standardHoursOf = (profile, semester) => {
  try {
    return allowance({ ...profile, currentSemester: semester }).standard;
  } catch (err) {
    if (err.code === "ALLOWANCE_UNDEFINED") return null;
    throw err;
  }
};

/** Whether a prerequisite counts as taken for a course in plan term `index`. */
const prereqMet = (prereq, index, assignedIndex) => {
  if (
    prereq.state === PREREQ_STATE.PASSED ||
    prereq.state === PREREQ_STATE.FAILED
  )
    return true;
  if (prereq.state === PREREQ_STATE.IN_PROGRESS && index > 0) return true;
  return assignedIndex !== undefined && assignedIndex < index;
};

/**
 * Pure rules: the plan terms with their allowed hours, and each remaining
 * course with the terms that offer it and the state of its prerequisites.
 *
 * @param {Object} input
 * @param {{ season: string, academicYear: string }[]} input.terms
 * @param {Object[]} input.remaining - Remaining courses (academic history shape).
 * @param {Object[]} input.registered - Courses of the term in progress (the processed schedule).
 * @param {Map<string, string>} input.stateByCourse - Course id -> best PREREQ_STATE.
 * @param {Set<string>} input.mandatoryIds - Mandatory course ids (Reqs 61, 63).
 * @param {Map<string, Set<string>>} input.publishedByTerm - Term key -> course ids with a published offering.
 * @param {Object} input.profile - The student's profile (semester, standing, GPA).
 * @param {number} input.extraHours - Paid or deferred extra hours for the term in progress.
 * @param {boolean} [input.scheduleProcessed] - The term in progress has a PROCESSED schedule.
 * @param {boolean} [input.scheduleReopened] - It isn't processed because it was reopened.
 * @param {string|null} [input.exitExamCourseId] - The course an approved exit exam covers (Reqs 103, 109).
 * @param {Object|null} [input.exitExam] - The student's latest exit-exam request, for display.
 */
const buildPlanView = ({
  terms,
  remaining,
  registered,
  stateByCourse,
  mandatoryIds,
  publishedByTerm,
  profile,
  extraHours,
  scheduleProcessed = true,
  scheduleReopened = false,
  exitExamCourseId = null,
  exitExam = null,
}) => {
  const registeredIds = new Set(registered.map((c) => c.courseId));
  const semesters = semestersFor(terms, profile.currentSemester);
  const planTermsView = terms.map((term, index) => {
    const standardHours = standardHoursOf(profile, semesters[index]);
    const extra = index === 0 ? extraHours : 0;
    const isSummer = term.season === Season.SUMMER;
    const allowance = standardHours === null ? null : standardHours + extra;
    // Summer holds at most 12 hours, so its allowance never goes above that.
    const allowedHours = isSummer
      ? Math.min(allowance ?? MAX_SUMMER_HOURS, MAX_SUMMER_HOURS)
      : allowance;
    return {
      ...term,
      isCurrent: index === 0,
      // CURRENT: the term in progress. BASE: a Winter or Spring up to semester
      // 10, always in the plan. SUMMER: added or removed by the advisor.
      // EXTRA: a Winter or Spring after semester 10, added by the advisor.
      kind:
        index === 0
          ? "CURRENT"
          : isSummer
            ? "SUMMER"
            : semesters[index] <= GRADUATION_LAST_SEMESTER
              ? "BASE"
              : "EXTRA",
      semester: semesters[index],
      standardHours,
      extraHours: extra,
      allowedHours,
      registered: index === 0 ? registered : [],
    };
  });

  const courses = remaining
    .filter((course) => !registeredIds.has(course.courseId))
    .map((course) => ({
      courseId: course.courseId,
      courseCode: course.courseCode,
      name: course.name,
      creditHours: course.creditHours,
      recommendedSemester: course.recommendedSemester,
      history: [PREREQ_STATE.FAILED, PREREQ_STATE.UNATTENDED].includes(
        stateByCourse.get(course.courseId),
      )
        ? stateByCourse.get(course.courseId)
        : null,
      isMandatory: mandatoryIds.has(course.courseId),
      // An approved exit exam stands in for this course: it takes no term, and the plan counts it as covered.
      hasExitExam: course.courseId === exitExamCourseId,
      // The term in progress is fixed, so a course is only ever offered in a planned term.
      // Summer can take any remaining course; Winter and Spring only their own
      // catalogue courses or a published offering.
      offeredIn: terms
        .slice(1)
        .filter(
          (term) =>
            term.season === "SUMMER" ||
            course.offeringSeasons.includes(term.season) ||
            publishedByTerm.get(termKey(term))?.has(course.courseId),
        )
        .map(termKey),
      prerequisites: course.prerequisites.map((p) => ({
        courseId: p.courseId,
        courseCode: p.courseCode,
        state: stateByCourse.get(p.courseId) ?? PREREQ_STATE.NONE,
      })),
    }));

  return {
    terms: planTermsView,
    courses,
    maxTermHours: MAX_TERM_HOURS,
    summerMaxHours: MAX_SUMMER_HOURS,
    // Probation students can't receive extra hours (Req 83), so not even the last year goes above the allowance.
    isProbation: isOnProbation(profile),
    scheduleProcessed,
    scheduleReopened,
    exitExam,
  };
};

/** Hours in each plan term: the courses registered now (first term) plus the assigned ones. */
const hoursByTerm = (view, assignments) =>
  view.terms.map(
    (term) =>
      term.registered.reduce((total, c) => total + c.creditHours, 0) +
      assignments
        .filter((a) => termKey(a) === termKey(term))
        .reduce(
          (total, a) =>
            total +
            (view.courses.find((c) => c.courseId === a.courseId)?.creditHours ??
              0),
          0,
        ),
  );

/**
 * Which terms are in the plan: the term in progress and every Winter and Spring
 * up to semester 10 always; a Summer when the advisor added it (and the term
 * before it is in the plan); the first `extraTerms` Winter or Spring terms after
 * semester 10.
 *
 * @param {{ terms: Object[] }} view
 * @param {{ summers?: string[], extraTerms?: number }} structure
 * @returns {boolean[]} One flag per view term.
 */
const includedTerms = (view, { summers = [], extraTerms = 0 } = {}) => {
  const included = [];
  let extraSeen = 0;
  view.terms.forEach((term, index) => {
    if (term.kind === "CURRENT" || term.kind === "BASE") included.push(true);
    else if (term.kind === "EXTRA") {
      extraSeen += 1;
      included.push(extraSeen <= extraTerms);
    } else
      included.push(
        summers.includes(term.academicYear) && included[index - 1] === true,
      );
  });
  return included;
};

/**
 * The most hours each term may hold (null for a term not in the plan). The
 * term in progress follows its schedule, so its allowance. Summer holds 12.
 * A Winter or Spring holds its standard allowance, except in the plan's last
 * academic year (the one the last term with courses belongs to: Winter 2026
 * and Spring 2027 are one year), where it may go up to 34 (Req 83), unless the student is on probation.
 */
const termLimits = (view, hours, included) => {
  let last = 0;
  hours.forEach((h, i) => {
    if (included[i] && h > 0) last = i;
  });
  return view.terms.map((term, i) => {
    if (!included[i]) return null;
    if (term.season === Season.SUMMER) return MAX_SUMMER_HOURS;
    if (i === 0) return term.allowedHours;
    if (
      !view.isProbation &&
      view.terms[i].academicYear === view.terms[last].academicYear
    )
      return MAX_TERM_HOURS;
    return term.allowedHours ?? MAX_TERM_HOURS;
  });
};

/**
 * The most hours a draft may hold per term when it is saved (null for a term
 * not in the plan): 34 in any Winter or Spring, so moving the plan's last year
 * (by adding terms) never stops a draft from saving. Summer and the term in
 * progress, and a probation student's terms, keep their limit. Submitting
 * checks termLimits.
 */
const termSaveLimits = (view, hours, included) =>
  termLimits(view, hours, included).map((limit, i) =>
    limit !== null &&
    i > 0 &&
    !view.isProbation &&
    view.terms[i].season !== Season.SUMMER
      ? Math.max(limit, MAX_TERM_HOURS)
      : limit,
  );

/** The Summers and added terms a request may keep: real candidate Summers, at most MAX_EXTRA_TERMS terms. */
const normaliseStructure = (view, { summers = [], extraTerms = 0 } = {}) => {
  const years = new Set(
    view.terms.filter((t) => t.kind === "SUMMER").map((t) => t.academicYear),
  );
  return {
    summers: [...new Set(summers)].filter((year) => years.has(year)),
    extraTerms: Math.max(
      0,
      Math.min(MAX_EXTRA_TERMS, Math.trunc(extraTerms) || 0),
    ),
  };
};

/**
 * Checks each assignment: a remaining course, once, in a term of the plan that
 * offers it, with its prerequisites taken or planned earlier. Then no term may
 * go above its save limit (see termSaveLimits; the plan's last year only
 * matters when submitting). Anything else (unfinished, over the allowance)
 * may be saved.
 *
 * @returns {{ course: string, season: string, academicYear: string }[]} For the model.
 */
const validateAssignments = (
  view,
  assignments,
  structure = {},
  { isSubmitting = false } = {},
) => {
  const keys = view.terms.map(termKey);
  const included = includedTerms(view, structure);
  const byId = new Map(view.courses.map((course) => [course.courseId, course]));
  const indexOf = new Map();
  for (const a of assignments) {
    const course = byId.get(a.courseId);
    if (!course) {
      throw new AppError(
        "An assigned course is not one of the student's remaining courses.",
        400,
        "COURSE_NOT_REMAINING",
      );
    }
    if (indexOf.has(a.courseId)) {
      throw new AppError(
        `${course.courseCode} is assigned more than once.`,
        400,
        "COURSE_ASSIGNED_TWICE",
      );
    }
    const index = keys.indexOf(termKey(a));
    if (index === -1 || !included[index]) {
      throw new AppError(
        `${termName(a)} is not one of the plan's terms.`,
        400,
        "TERM_NOT_IN_PLAN",
      );
    }
    if (index === 0) {
      throw new AppError(
        `${termName(a)} is the term in progress; its courses come from the processed schedule.`,
        400,
        "CURRENT_TERM_FIXED",
      );
    }
    if (course.hasExitExam) {
      throw new AppError(
        `${course.courseCode} is covered by an approved exit exam, so it doesn't go in a term.`,
        400,
        "COURSE_HAS_EXIT_EXAM",
        { courseId: a.courseId },
      );
    }
    indexOf.set(a.courseId, index);
  }

  for (const a of assignments) {
    const course = byId.get(a.courseId);
    const index = indexOf.get(a.courseId);
    if (!course.offeredIn.includes(keys[index])) {
      throw new AppError(
        `${course.courseCode} is not offered in ${termName(a)}.`,
        400,
        "COURSE_NOT_OFFERED",
        {
          courseId: a.courseId,
        },
      );
    }
    const missing = course.prerequisites.filter(
      (p) => !prereqMet(p, index, indexOf.get(p.courseId)),
    );
    if (missing.length > 0) {
      const codes = missing.map((p) => p.courseCode);
      throw new AppError(
        `${course.courseCode} needs ${codes.join(", ")} first.`,
        400,
        "PREREQUISITES_NOT_MET",
        {
          courseId: a.courseId,
          courseCodes: codes,
        },
      );
    }
  }

  const hours = hoursByTerm(view, assignments);
  const limits = (isSubmitting ? termLimits : termSaveLimits)(
    view,
    hours,
    included,
  );
  const over = view.terms.findIndex(
    (_, index) =>
      index > 0 && limits[index] !== null && hours[index] > limits[index],
  );
  if (over !== -1) {
    throw new AppError(
      `Can't ${isSubmitting ? "submit" : "save the draft"}: ${termName(view.terms[over])} is over the ${limits[over]}-hour limit.`,
      400,
      "TERM_OVER_MAX_HOURS",
      { hours: hours[over] },
    );
  }

  return assignments.map((a) => ({
    course: a.courseId,
    season: a.season,
    academicYear: a.academicYear,
  }));
};

/** The best state of each course the student has a record of: enrollments plus the courses taken now. */
const statesFrom = (enrollments, currentCourses) => {
  const states = new Map();
  const keep = (courseId, state) => {
    const before = states.get(courseId);
    if (!before || STATE_RANK.indexOf(state) < STATE_RANK.indexOf(before))
      states.set(courseId, state);
  };
  for (const enrollment of enrollments) {
    if (Object.values(PREREQ_STATE).includes(enrollment.status))
      keep(String(enrollment.course), enrollment.status);
  }
  for (const course of currentCourses)
    keep(course.courseId, PREREQ_STATE.IN_PROGRESS);
  return states;
};

/** Course ids with a published offering, per plan term that exists as an academic term. */
const loadPublished = async (terms) => {
  const found = await AcademicTerm.find({
    $or: terms.map((t) => ({ season: t.season, academicYear: t.academicYear })),
  })
    .select("season academicYear")
    .lean();
  const keyById = new Map(found.map((t) => [String(t._id), termKey(t)]));
  const offerings = await CourseOffering.find({
    term: { $in: found.map((t) => t._id) },
    publicationStatus: PublicationStatus.PUBLISHED,
  })
    .select("course term")
    .lean();
  const published = new Map();
  for (const offering of offerings) {
    const key = keyById.get(String(offering.term));
    if (!published.has(key)) published.set(key, new Set());
    published.get(key).add(String(offering.course));
  }
  return published;
};

/** Extra hours the student paid for or deferred in the term in progress (Reqs 91, 92). */
const loadActiveExtraHours = async (studentId, termId) => {
  const requests = await ExtraHoursRequest.find({
    student: studentId,
    term: termId,
    activatedAt: { $ne: null },
    decision: ExtraHoursDecision.APPROVED,
  })
    .select("requestedHours")
    .lean();
  return requests.reduce((total, r) => total + (r.requestedHours ?? 0), 0);
};

/** The student's advising schedule for the term in progress, or null. */
const findCurrentSchedule = (studentId, termId) =>
  Schedule.findOne({
    student: studentId,
    term: termId,
    scheduleType: ScheduleType.ADVISING,
  })
    .select("_id workflowStatus entries.course")
    .lean();

/** Whether a schedule that isn't processed got there by being reopened (Req 82). */
const wasReopened = async (schedule) => {
  if (!schedule || schedule.workflowStatus === AdvisingWorkflowStatus.PROCESSED)
    return false;
  if (schedule.workflowStatus === AdvisingWorkflowStatus.REOPENED) return true;
  return Boolean(
    await ActivityLog.exists({
      entityId: schedule._id,
      action: "SCHEDULE_REOPEN",
    }),
  );
};

/**
 * Each student's advising schedule state in the term in progress:
 * PROCESSED, REOPENED (reopened and not processed again) or NOT_PROCESSED.
 */
const scheduleStates = async (studentIds) => {
  const states = new Map(studentIds.map((id) => [String(id), "NOT_PROCESSED"]));
  const term = await getCurrentTerm();
  if (!term) return states;
  const schedules = await Schedule.find({
    student: { $in: studentIds },
    term: term._id,
    scheduleType: ScheduleType.ADVISING,
  })
    .select("student workflowStatus")
    .lean();
  const unprocessed = schedules.filter(
    (s) => s.workflowStatus !== AdvisingWorkflowStatus.PROCESSED,
  );
  const reopenLogged = new Set(
    (
      await ActivityLog.find({
        entityId: { $in: unprocessed.map((s) => s._id) },
        action: "SCHEDULE_REOPEN",
      })
        .select("entityId")
        .lean()
    ).map((l) => String(l.entityId)),
  );
  for (const s of schedules) {
    if (s.workflowStatus === AdvisingWorkflowStatus.PROCESSED)
      states.set(String(s.student), "PROCESSED");
    else if (
      s.workflowStatus === AdvisingWorkflowStatus.REOPENED ||
      reopenLogged.has(String(s._id))
    ) {
      states.set(String(s.student), "REOPENED");
    }
  }
  return states;
};

/**
 * The courses of the term in progress: the processed schedule's courses plus
 * any course the student is enrolled in now.
 */
const loadCurrentCourses = async (history, schedule) => {
  const byId = new Map(
    history.currentCourses.map((c) => [
      c.courseId,
      {
        courseId: c.courseId,
        courseCode: c.courseCode,
        name: c.name,
        creditHours: c.creditHours,
      },
    ]),
  );
  const scheduled = [
    ...new Set((schedule?.entries ?? []).map((e) => String(e.course))),
  ].filter((id) => !byId.has(id));
  if (scheduled.length > 0) {
    const found = await Course.find({ _id: { $in: scheduled } })
      .select("code name lectureHours tutorialHours labHours")
      .lean();
    for (const c of found) {
      byId.set(String(c._id), {
        courseId: String(c._id),
        courseCode: c.code,
        name: c.name,
        // Catalogue hours are lecture + tutorial + lab, as everywhere else.
        creditHours:
          (c.lectureHours || 0) + (c.tutorialHours || 0) + (c.labHours || 0),
      });
    }
  }
  return [...byId.values()].sort((a, b) =>
    a.courseCode.localeCompare(b.courseCode),
  );
};

/** An exit-exam request as the plan pages show it. */
const toExitExam = (request) => ({
  id: String(request._id),
  course: {
    id: String(request.course?._id ?? request.course),
    courseCode: request.course?.code ?? null,
    name: request.course?.name ?? null,
  },
  reason: request.reason,
  explanation: request.explanation,
  status: request.status,
  responseNote: request.responseNote ?? "",
  requestedBy: request.requestedBy?.fullName
    ? { fullName: request.requestedBy.fullName }
    : null,
  createdAt: request.createdAt,
  decidedAt: request.decidedAt ?? null,
});

/** The student's latest exit-exam request (any status), or null. */
const loadLatestExitExam = async (studentId) => {
  const request = await ExitExamRequest.findOne({ student: studentId })
    .sort({ createdAt: -1 })
    .populate({ path: "course", select: "code name" })
    .populate({ path: "requestedBy", select: "fullName" })
    .lean();
  return request ? toExitExam(request) : null;
};

/** Loads everything the plan needs for one student. */
const loadPlanView = async (student) => {
  const [history, currentTerm, mandatory, enrollments] = await Promise.all([
    getAcademicHistory(student._id),
    getCurrentTerm(),
    getMandatoryCourses(student._id),
    CourseEnrollment.find({ student: student._id })
      .select("course status")
      .lean(),
  ]);
  if (!currentTerm)
    throw new AppError(
      "There is no academic term in progress.",
      409,
      "NO_CURRENT_TERM",
    );
  const terms = candidateTerms(
    currentTerm,
    student.studentProfile.currentSemester,
  );
  const [publishedByTerm, extraHours, schedule, exitExam] = await Promise.all([
    loadPublished(terms),
    loadActiveExtraHours(student._id, currentTerm._id),
    findCurrentSchedule(student._id, currentTerm._id),
    loadLatestExitExam(student._id),
  ]);
  const [registered, scheduleReopened] = await Promise.all([
    loadCurrentCourses(history, schedule),
    wasReopened(schedule),
  ]);
  return buildPlanView({
    terms,
    remaining: history.remainingCourses,
    registered,
    stateByCourse: statesFrom(enrollments, registered),
    mandatoryIds: new Set(mandatory.mandatoryCourses.map((c) => c.courseId)),
    publishedByTerm,
    profile: student.studentProfile,
    extraHours,
    scheduleProcessed:
      schedule?.workflowStatus === AdvisingWorkflowStatus.PROCESSED,
    scheduleReopened,
    exitExamCourseId:
      exitExam?.status === RequestStatus.APPROVED ? exitExam.course.id : null,
    exitExam,
  });
};

/** Plans are made on top of a finished term: refuses while the schedule isn't PROCESSED. */
const requireProcessedSchedule = (view) => {
  if (!view.scheduleProcessed) {
    throw new AppError(
      view.scheduleReopened
        ? "This term's schedule was reopened and isn't finalized yet. A graduation plan can be made once it's finalized again."
        : "This term's schedule isn't finalized yet. A graduation plan can be made once it is.",
      409,
      "SCHEDULE_NOT_PROCESSED",
    );
  }
};

const toAssignments = (plan) =>
  plan.assignments.map((a) => ({
    courseId: String(a.course),
    season: a.season,
    academicYear: a.academicYear,
  }));

/** Who submitted a plan; older plans have no submittedBy, so their creator. Needs both populated. */
const submitterOf = (plan) => {
  if (plan.status === GraduationPlanStatus.DRAFT && !plan.submittedAt)
    return null;
  const by = plan.submittedBy?.fullName
    ? plan.submittedBy
    : plan.createdBy?.fullName
      ? plan.createdBy
      : null;
  return by
    ? { id: String(by._id), fullName: by.fullName, email: by.email }
    : null;
};

const toPlan = (plan) => ({
  id: String(plan._id),
  studentId: String(plan.student),
  status: plan.status,
  assignments: toAssignments(plan),
  summers: plan.summers ?? [],
  extraTerms: plan.extraTerms ?? 0,
  submittedAt: plan.submittedAt ?? null,
  submittedBy: submitterOf(plan),
  decision: plan.decision?.outcome
    ? {
        outcome: plan.decision.outcome,
        note: plan.decision.note ?? "",
        decidedAt: plan.decision.decidedAt ?? null,
      }
    : null,
  createdAt: plan.createdAt,
  updatedAt: plan.updatedAt,
});

/**
 * The student's current advisor sees the plan in any status, including a draft
 * left by a previous advisor (they may keep it or delete it and start again).
 * Advisors only reach a plan through findAssignedStudent. A coordinator sees
 * only plans that were submitted.
 */
const canSeePlan = (actor, plan) =>
  actor.role === Role.ADVISOR || plan.status !== GraduationPlanStatus.DRAFT;

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The signed-in advisor's own advising students who may get a graduation plan
 * (semester 9 and up), each with the plan the advisor can see.
 *
 * @param {Object} actor - The signed-in advisor.
 * @param {{ q?: string, page?: number, limit?: number }} query
 * @returns {Promise<{ data: Object[], meta: Object }>}
 */
const listCandidates = async (
  actor,
  { q, page = DEFAULT_PAGE, limit = DEFAULT_LIMIT } = {},
) => {
  const filter = {
    role: Role.STUDENT,
    "studentProfile.studentType": StudentType.ADVISING,
    // Only the students this advisor currently advises.
    "studentProfile.advisorHistory": {
      $elemMatch: { advisor: actor._id, endedAt: null },
    },
  };
  if (q) {
    const pattern = new RegExp(escapeRegex(q), "i");
    filter.$or = [
      { fullName: pattern },
      { email: pattern },
      { "studentProfile.studentId": pattern },
    ];
  }

  // Students whose schedule is finalized come first; the rest can't be planned
  // yet and go to the bottom. An advisor has few candidates, so sort in memory.
  // A submitted or accepted plan fixes the term's courses: a reopen can then only
  // change slots, so the student still counts as finalized.
  const all = await User.find(filter)
    .select("fullName email studentProfile")
    .sort({ fullName: 1, _id: 1 })
    .lean();
  const [states, plans] = await Promise.all([
    scheduleStates(all.map((s) => s._id)),
    GraduationPlan.find({
      student: { $in: all.map((s) => s._id) },
      status: { $in: ACTIVE_STATUSES },
    }).lean(),
  ]);
  const planOf = (student) =>
    plans.find(
      (p) => String(p.student) === String(student._id) && canSeePlan(actor, p),
    );
  const stateOf = (student) =>
    LOCKING_STATUSES.includes(planOf(student)?.status)
      ? "PROCESSED"
      : states.get(String(student._id));
  const ready = (s) => stateOf(s) === "PROCESSED";
  const sorted = [...all.filter(ready), ...all.filter((s) => !ready(s))];
  const total = sorted.length;
  const students = sorted.slice((page - 1) * limit, page * limit);

  const data = students.map((student) => {
    const plan = planOf(student);
    const scheduleState = stateOf(student);
    return {
      id: String(student._id),
      fullName: student.fullName,
      email: student.email,
      studentId: student.studentProfile.studentId,
      major: student.studentProfile.major,
      currentSemester: student.studentProfile.currentSemester,
      scheduleProcessed: scheduleState === "PROCESSED",
      scheduleReopened: scheduleState === "REOPENED",
      plan: plan
        ? {
            id: String(plan._id),
            status: plan.status,
            decision: plan.decision?.outcome ?? null,
          }
        : null,
    };
  });

  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

/** The student, only when the signed-in advisor is their current advisor. */
const findAssignedStudent = async (actor, studentId) => {
  const student = await findAdvisingStudent(studentId);
  // A coordinator reads submitted plans of any student.
  if (actor.role !== Role.ADVISOR) return student;
  const current = (student.studentProfile?.advisorHistory ?? []).find(
    (entry) => !entry.endedAt,
  );
  const advisorId = current?.advisor?._id ?? current?.advisor;
  if (!advisorId || String(advisorId) !== String(actor._id)) {
    throw new AppError(
      "This student is not assigned to you.",
      403,
      "STUDENT_NOT_ASSIGNED",
    );
  }
  return student;
};

const requireActiveAdvisor = async (actor) => {
  const advisor = await User.findById(actor._id)
    .select("advisorProfile.advisingStatus")
    .lean();
  if (advisor?.advisorProfile?.advisingStatus !== AdvisingStatus.ACTIVE) {
    throw new AppError(
      "You are not an active advisor in the advising system.",
      403,
      "ADVISOR_NOT_ACTIVE",
    );
  }
};

const studentSummary = (student) => ({
  id: String(student._id),
  fullName: student.fullName,
  studentId: student.studentProfile.studentId,
  major: student.studentProfile.major,
  currentSemester: student.studentProfile.currentSemester,
});

/**
 * The plan of one student that the requester may see, with the plan terms and
 * every remaining course.
 *
 * @returns {Promise<{ student: Object, plan: Object|null, terms: Object[], courses: Object[], maxTermHours: number }>}
 */
const getStudentPlan = async (actor, studentId) => {
  const student = await findAssignedStudent(actor, studentId);
  const [view, plans] = await Promise.all([
    loadPlanView(student),
    GraduationPlan.find({
      student: student._id,
      status: { $in: ACTIVE_STATUSES },
    })
      .populate({ path: "submittedBy", select: "fullName email" })
      .populate({ path: "createdBy", select: "fullName email" })
      .lean(),
  ]);
  const plan = plans.find((p) => canSeePlan(actor, p));
  return {
    student: studentSummary(student),
    plan: plan ? toPlan(plan) : null,
    ...view,
  };
};

/**
 * Req 103/106: creates a private draft plan.
 *
 * @param {Object} actor - The signed-in, active advisor.
 * @param {string} studentId
 * @param {Object[]} [assignments] - `{ courseId, season, academicYear }` placed so far.
 * @throws {AppError} 403 inactive or not the student's advisor, 400/404 bad student,
 *   the assignment errors, 409 PLAN_ALREADY_EXISTS.
 */
const createPlan = async (
  actor,
  studentId,
  { assignments = [], ...rawStructure } = {},
) => {
  await requireActiveAdvisor(actor);
  const student = await findAssignedStudent(actor, studentId);
  if (
    await GraduationPlan.exists({
      student: student._id,
      status: { $in: ACTIVE_STATUSES },
    })
  ) {
    throw new AppError(
      "This student already has a graduation plan.",
      409,
      "PLAN_ALREADY_EXISTS",
    );
  }
  const view = await loadPlanView(student);
  requireProcessedSchedule(view);
  const structure = normaliseStructure(view, rawStructure);
  const plan = await GraduationPlan.create({
    student: student._id,
    createdBy: actor._id,
    assignments: validateAssignments(view, assignments, structure),
    ...structure,
  });
  return { plan: toPlan(plan) };
};

/**
 * Reqs 104/106: replaces the assignments of the student's draft plan.
 *
 * @throws {AppError} 404 PLAN_NOT_FOUND, 409 PLAN_NOT_EDITABLE, plus the assignment errors.
 */
const updatePlan = async (
  actor,
  studentId,
  { assignments = [], ...rawStructure } = {},
) => {
  await requireActiveAdvisor(actor);
  const student = await findAssignedStudent(actor, studentId);
  const plan = await GraduationPlan.findOne({
    student: student._id,
    status: { $in: ACTIVE_STATUSES },
  });
  if (!plan)
    throw new AppError(
      "No graduation plan found for this student.",
      404,
      "PLAN_NOT_FOUND",
    );
  if (plan.status !== GraduationPlanStatus.DRAFT) {
    throw new AppError(
      "Only a draft plan can be edited.",
      409,
      "PLAN_NOT_EDITABLE",
    );
  }
  const view = await loadPlanView(student);
  requireProcessedSchedule(view);
  const structure = normaliseStructure(view, rawStructure);
  plan.assignments = validateAssignments(view, assignments, structure);
  Object.assign(plan, structure);
  await plan.save();
  return { plan: toPlan(plan) };
};

/**
 * Req 107: saves the student's draft with these assignments and submits it.
 * Every remaining course must be assigned. The plan then becomes read-only
 * while it awaits the coordinator's decision.
 *
 * @throws {AppError} 404 PLAN_NOT_FOUND, 409 PLAN_NOT_EDITABLE, 409 SCHEDULE_NOT_PROCESSED,
 *   400 PLAN_INCOMPLETE, plus the assignment errors.
 */
const submitPlan = async (
  actor,
  studentId,
  { assignments = [], ...rawStructure } = {},
) => {
  await requireActiveAdvisor(actor);
  const student = await findAssignedStudent(actor, studentId);
  const plan = await GraduationPlan.findOne({
    student: student._id,
    status: { $in: ACTIVE_STATUSES },
  });
  if (!plan)
    throw new AppError(
      "Save the plan as a draft before submitting it.",
      404,
      "PLAN_NOT_FOUND",
    );
  if (plan.status !== GraduationPlanStatus.DRAFT) {
    throw new AppError(
      "This plan was already submitted.",
      409,
      "PLAN_NOT_EDITABLE",
    );
  }
  const view = await loadPlanView(student);
  requireProcessedSchedule(view);
  const structure = normaliseStructure(view, rawStructure);
  const validated = validateAssignments(view, assignments, structure, {
    isSubmitting: true,
  });
  // Every remaining course needs a term, except the one an approved exit exam covers (Req 107).
  const placed = new Set(validated.map((a) => String(a.course)));
  const unplaced = view.courses.filter(
    (course) => !course.hasExitExam && !placed.has(course.courseId),
  );
  if (unplaced.length > 0) {
    const failed = unplaced.filter(
      (course) => course.history === PREREQ_STATE.FAILED,
    );
    const left = unplaced.length;
    throw new AppError(
      `Can't submit yet: ${left} remaining ${left === 1 ? "course isn't" : "courses aren't"} assigned to a term.`,
      400,
      "PLAN_INCOMPLETE",
      { unassigned: left, failedUnassigned: failed.map((c) => c.courseCode) },
    );
  }
  plan.assignments = validated;
  Object.assign(plan, structure);
  plan.status = GraduationPlanStatus.SUBMITTED;
  plan.submittedAt = new Date();
  plan.submittedBy = actor._id;
  // A rejected plan that is submitted again awaits a new decision.
  plan.decision = undefined;
  await plan.save();
  // Every submission is kept, with its own decision, for the coordinator (Req 110).
  await GraduationPlanSubmission.create({
    plan: plan._id,
    student: student._id,
    submittedBy: actor._id,
    submittedAt: plan.submittedAt,
    assignments: plan.assignments,
    ...structure,
  });
  await notifySafely(() =>
    emitGraduationPlanSubmittedNotification({ student, planId: plan._id }),
  );
  return { plan: toPlan(plan) };
};

/**
 * Req 113: the coordinator accepts or rejects a submission. Acceptance makes
 * the plan ACCEPTED (read-only). Rejection returns it to its advisor as a
 * DRAFT, with the decision and note, so they can fix it and submit again. The
 * submission keeps its outcome either way.
 *
 * @param {Object} actor - The coordinator.
 * @param {string} id - The submission's id, or the plan's id (its latest submission).
 * @param {{ outcome: "ACCEPTED"|"REJECTED", note?: string }} decision
 * @throws {AppError} 404 PLAN_NOT_FOUND, 409 PLAN_NOT_SUBMITTED, 400 NOTE_REQUIRED.
 */
const decidePlan = async (actor, id, { outcome, note = "" }) => {
  const submission =
    (await GraduationPlanSubmission.findById(id)) ??
    (await GraduationPlanSubmission.findOne({ plan: id }).sort({
      submittedAt: -1,
    }));
  if (!submission)
    throw new AppError("No graduation plan found.", 404, "PLAN_NOT_FOUND");
  const plan = await GraduationPlan.findById(submission.plan);
  if (
    submission.status !== GraduationPlanSubmissionStatus.SUBMITTED ||
    !plan ||
    plan.status !== GraduationPlanStatus.SUBMITTED
  ) {
    throw new AppError(
      "Only a submitted plan can be accepted or rejected.",
      409,
      "PLAN_NOT_SUBMITTED",
    );
  }
  if (outcome === "REJECTED" && !note.trim()) {
    throw new AppError(
      "Say what needs fixing when rejecting a plan.",
      400,
      "NOTE_REQUIRED",
    );
  }
  const decidedAt = new Date();
  submission.status = outcome;
  submission.decision = { note: note.trim(), decidedBy: actor._id, decidedAt };
  plan.status =
    outcome === "ACCEPTED"
      ? GraduationPlanStatus.ACCEPTED
      : GraduationPlanStatus.DRAFT;
  plan.decision = {
    outcome,
    note: note.trim(),
    decidedBy: actor._id,
    decidedAt,
  };
  await submission.save();
  await plan.save();
  if (outcome === "ACCEPTED") {
    await notifySafely(() =>
      emitGraduationPlanDecisionNotification({
        studentId: plan.student,
        decision: outcome,
        planId: plan._id,
      }),
    );
  }
  return { plan: toPlan(plan), submissionId: String(submission._id) };
};

/**
 * Req 105: deletes the student's draft plan, even one a previous advisor started. A submitted plan cannot be deleted.
 *
 * @throws {AppError} 403 STUDENT_NOT_ASSIGNED, 404 PLAN_NOT_FOUND, 409 PLAN_NOT_DELETABLE.
 */
const deletePlan = async (actor, studentId) => {
  await requireActiveAdvisor(actor);
  const student = await findAssignedStudent(actor, studentId);
  const plan = await GraduationPlan.findOne({
    student: student._id,
    status: { $in: ACTIVE_STATUSES },
  });
  if (!plan)
    throw new AppError(
      "No graduation plan found for this student.",
      404,
      "PLAN_NOT_FOUND",
    );
  if (plan.status !== GraduationPlanStatus.DRAFT) {
    throw new AppError(
      "Only a draft plan can be deleted.",
      409,
      "PLAN_NOT_DELETABLE",
    );
  }
  await plan.deleteOne();
};

/** A failed notification must not undo the plan change it reports. */
const notifySafely = async (send) => {
  try {
    await send();
  } catch {
    // Notifications are best effort.
  }
};

/**
 * Reqs 110-112: every submission of a graduation plan, for the coordinator:
 * awaiting a decision, accepted or rejected. A student may have several (a
 * rejected plan can be fixed and submitted again). Drafts stay private.
 * Submissions awaiting a decision come first, newest first.
 *
 * @param {Object} query
 * @param {string} [query.q] - Part of a student's ID, name or email, or of the advisor's name or GUC email.
 * @param {"SUBMITTED"|"ACCEPTED"|"REJECTED"} [query.status]
 * @param {string} [query.advisor] - The submitting advisor's id.
 * @param {string} [query.submittedFrom] - "YYYY-MM-DD", inclusive.
 * @param {string} [query.submittedTo] - "YYYY-MM-DD", inclusive.
 */
const listSubmittedPlans = async ({
  q,
  status,
  advisor,
  submittedFrom,
  submittedTo,
  page = DEFAULT_PAGE,
  limit = DEFAULT_LIMIT,
} = {}) => {
  const filter = {};
  if (status) {
    if (Array.isArray(status)) {
      filter.status = status.length === 1 ? status[0] : { $in: status };
    } else {
      filter.status = status;
    }
  }
  // aggregate() doesn't cast strings to ObjectIds.
  if (advisor) {
    if (Array.isArray(advisor)) {
      const ids = advisor.map((id) => new mongoose.Types.ObjectId(id));
      filter.submittedBy = ids.length === 1 ? ids[0] : { $in: ids };
    } else {
      filter.submittedBy = new mongoose.Types.ObjectId(advisor);
    }
  }
  if (submittedFrom || submittedTo) {
    filter.submittedAt = {};
    if (submittedFrom)
      filter.submittedAt.$gte = new Date(`${submittedFrom}T00:00:00.000Z`);
    if (submittedTo) {
      filter.submittedAt.$lt = new Date(
        new Date(`${submittedTo}T00:00:00.000Z`).getTime() + 86400000,
      );
    }
  }
  if (q) {
    const pattern = new RegExp(escapeRegex(q), "i");
    const [students, advisors] = await Promise.all([
      // Req 112 asks for the student ID; the student's name and email are matched too.
      User.find({
        role: Role.STUDENT,
        $or: [
          { "studentProfile.studentId": pattern },
          { fullName: pattern },
          { email: pattern },
        ],
      })
        .select("_id")
        .lean(),
      User.find({
        role: Role.ADVISOR,
        $or: [{ fullName: pattern }, { email: pattern }],
      })
        .select("_id")
        .lean(),
    ]);
    filter.$or = [
      { student: { $in: students.map((u) => u._id) } },
      { submittedBy: { $in: advisors.map((u) => u._id) } },
    ];
  }

  const [submissions, total] = await Promise.all([
    GraduationPlanSubmission.aggregate([
      { $match: filter },
      // Awaiting a decision first, then newest first.
      {
        $addFields: {
          awaiting: {
            $cond: [
              { $eq: ["$status", GraduationPlanSubmissionStatus.SUBMITTED] },
              0,
              1,
            ],
          },
        },
      },
      { $sort: { awaiting: 1, submittedAt: -1, _id: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
    ]),
    GraduationPlanSubmission.countDocuments(filter),
  ]);
  const people = await User.find({
    _id: {
      $in: [
        ...submissions.map((x) => x.student),
        ...submissions.map((x) => x.submittedBy),
      ],
    },
  })
    .select("fullName email studentProfile")
    .lean();
  const byId = new Map(people.map((u) => [String(u._id), u]));

  const data = submissions.map((submission) => {
    const student = byId.get(String(submission.student));
    const by = byId.get(String(submission.submittedBy));
    return {
      id: String(submission._id),
      planId: String(submission.plan),
      status: submission.status,
      submittedAt: submission.submittedAt,
      decidedAt: submission.decision?.decidedAt ?? null,
      courseCount: submission.assignments.length,
      student: student
        ? {
            id: String(student._id),
            fullName: student.fullName,
            email: student.email,
            studentId: student.studentProfile?.studentId ?? null,
            major: student.studentProfile?.major ?? null,
            currentSemester: student.studentProfile?.currentSemester ?? null,
          }
        : null,
      advisor: by
        ? { id: String(by._id), fullName: by.fullName, email: by.email }
        : null,
    };
  });
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

/**
 * Req 113: one submission as submitted, laid out on the plan terms like the
 * advisor's plan, for the coordinator to review. A rejected submission reads
 * as a draft with a REJECTED decision, like the plan it went back to.
 *
 * @throws {AppError} 404 PLAN_NOT_FOUND.
 */
const getSubmissionView = async (submissionId) => {
  const submission = await GraduationPlanSubmission.findById(submissionId)
    .populate({ path: "submittedBy", select: "fullName email" })
    .lean();
  if (!submission)
    throw new AppError("No graduation plan found.", 404, "PLAN_NOT_FOUND");
  const student = await findAdvisingStudent(submission.student);
  const view = await loadPlanView(student);
  const by = submission.submittedBy;
  const decided =
    submission.status !== GraduationPlanSubmissionStatus.SUBMITTED;
  return {
    student: studentSummary(student),
    plan: {
      id: String(submission._id),
      planId: String(submission.plan),
      studentId: String(submission.student),
      status:
        submission.status === GraduationPlanSubmissionStatus.REJECTED
          ? GraduationPlanStatus.DRAFT
          : submission.status,
      assignments: toAssignments(submission),
      summers: submission.summers ?? [],
      extraTerms: submission.extraTerms ?? 0,
      submittedAt: submission.submittedAt,
      submittedBy: by
        ? { id: String(by._id), fullName: by.fullName, email: by.email }
        : null,
      decision: decided
        ? {
            outcome: submission.status,
            note: submission.decision?.note ?? "",
            decidedAt: submission.decision?.decidedAt ?? null,
          }
        : null,
      createdAt: submission.createdAt,
      updatedAt: submission.updatedAt,
    },
    ...view,
  };
};

const SEASON_ORDER = [Season.WINTER, Season.SPRING, Season.SUMMER];

/** Terms in calendar order: by academic year, then Winter, Spring, Summer. */
const byTermOrder = (a, b) =>
  a.academicYear.localeCompare(b.academicYear) ||
  SEASON_ORDER.indexOf(a.season) - SEASON_ORDER.indexOf(b.season);

/**
 * Req 114: the logged-in advising student's accepted graduation plan, term by
 * term. A plan the coordinator has not accepted (a draft, one awaiting a
 * decision, or a rejected one) is not visible to the student, so `plan` is null.
 *
 * @param {Object} actor - The signed-in student.
 * @returns {Promise<{ plan: Object|null }>}
 * @throws {AppError} 403 when the student is not an advising student.
 */
const getMyAcceptedPlan = async (actor) => {
  if (actor.studentProfile?.studentType !== StudentType.ADVISING) {
    throw new AppError(
      "Graduation plans are only available to advising students.",
      403,
      "FORBIDDEN",
    );
  }
  const plan = await GraduationPlan.findOne({
    student: actor._id,
    status: GraduationPlanStatus.ACCEPTED,
  })
    .populate({
      path: "assignments.course",
      select: "code name lectureHours tutorialHours labHours",
    })
    .lean();
  if (!plan) return { plan: null };

  const byKey = new Map();
  for (const { course, season, academicYear } of plan.assignments) {
    if (!course) continue;
    const key = termKey({ season, academicYear });
    if (!byKey.has(key)) byKey.set(key, { season, academicYear, courses: [] });
    byKey.get(key).courses.push({
      courseId: String(course._id),
      courseCode: course.code,
      name: course.name,
      creditHours:
        (course.lectureHours ?? 0) +
        (course.tutorialHours ?? 0) +
        (course.labHours ?? 0),
    });
  }
  const terms = [...byKey.values()].sort(byTermOrder).map((term) => ({
    ...term,
    courses: term.courses.sort((a, b) =>
      a.courseCode.localeCompare(b.courseCode),
    ),
    hours: term.courses.reduce((sum, c) => sum + c.creditHours, 0),
  }));
  // The term in progress comes first, with the courses of its processed schedule.
  const currentTerm = await getCurrentTerm();
  if (currentTerm) {
    const [history, schedule] = await Promise.all([
      getAcademicHistory(actor._id),
      findCurrentSchedule(actor._id, currentTerm._id),
    ]);
    const registered = await loadCurrentCourses(history, schedule);
    registered.sort((a, b) => a.courseCode.localeCompare(b.courseCode));
    terms.unshift({
      season: currentTerm.season,
      academicYear: currentTerm.academicYear,
      isCurrent: true,
      courses: registered,
      hours: registered.reduce((sum, c) => sum + c.creditHours, 0),
    });
  }
  const decision = plan.decision ?? {};
  const exitExam = await ExitExamRequest.findOne({
    student: actor._id,
    status: RequestStatus.APPROVED,
  })
    .populate({ path: "course", select: "code name" })
    .lean();
  return {
    plan: {
      id: String(plan._id),
      terms,
      // The failed course an approved exit exam covers: it's in no term.
      exitExamCourse: exitExam?.course
        ? {
            courseId: String(exitExam.course._id),
            courseCode: exitExam.course.code,
            name: exitExam.course.name,
          }
        : null,
      // Only what the advisor planned: the term in progress is not counted.
      totalCourses: terms
        .filter((t) => !t.isCurrent)
        .reduce((sum, t) => sum + t.courses.length, 0),
      totalHours: terms
        .filter((t) => !t.isCurrent)
        .reduce((sum, t) => sum + t.hours, 0),
      acceptedAt: decision.decidedAt ?? null,
    },
  };
};

module.exports = {
  GRADUATION_LAST_SEMESTER,
  MAX_EXTRA_TERMS,
  getMyAcceptedPlan,
  MAX_TERM_HOURS,
  MAX_SUMMER_HOURS,
  PREREQ_STATE,
  nextTerm,
  candidateTerms,
  includedTerms,
  termLimits,
  semestersFor,
  buildPlanView,
  validateAssignments,
  listCandidates,
  listSubmittedPlans,
  getSubmissionView,
  getStudentPlan,
  loadPlanView,
  findAssignedStudent,
  requireActiveAdvisor,
  notifySafely,
  studentSummary,
  toExitExam,
  createPlan,
  updatePlan,
  submitPlan,
  decidePlan,
  deletePlan,
};
