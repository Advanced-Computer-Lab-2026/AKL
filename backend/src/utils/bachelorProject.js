/**
 * @file bachelorProject.js
 * @description Req 59: who may take the bachelor project. Pure: the service loads the courses and
 * the student's enrollments and passes them in.
 *
 * The rule (requirement sheet, Req 59): complete every course of semesters 1-6 and every English
 * course, RPW included. A student with only one or two failed courses from semesters 1-6 stays
 * eligible when all the English courses are complete.
 */

const { CourseType, EnrollmentStatus, Season } = require("../models/enums");

/** The last semester whose courses must be complete. */
const LAST_REQUIRED_SEMESTER = 6;

/** At most this many failed courses from semesters 1-6 may be outstanding. */
const MAX_OUTSTANDING_FAILED_COURSES = 2;

/** The English courses on the requirement sheet's curriculum tab; all must be complete. */
const ENGLISH_COURSE_CODES = Object.freeze(["AS 102", "SM 101", "CPS 402", "RPW 401"]);

/** With the project a student may take at most this many core courses... */
const MAX_CORE_WITH_PROJECT = 2;
/** ...and at most this many humanities (Req 60: two core courses and two humanities, four in all). */
const MAX_HUMANITIES_WITH_PROJECT = 2;

/** The order of the terms inside one academic year. */
const TERM_ORDER = Object.freeze([Season.WINTER, Season.SPRING, Season.SUMMER]);

/**
 * Where a project's term is, seen from `term`: THIS_TERM, UPCOMING or PAST.
 *
 * @param {{ season: string, academicYear: string }} project
 * @param {{ season: string, academicYear: string }} term
 */
const projectTiming = (project, term) => {
  const ahead =
    project.academicYear === term.academicYear
      ? TERM_ORDER.indexOf(project.season) - TERM_ORDER.indexOf(term.season)
      : project.academicYear.localeCompare(term.academicYear);
  if (ahead === 0) return "THIS_TERM";
  return ahead > 0 ? "UPCOMING" : "PAST";
};

/**
 * The academic year of the next term of `season`, counting the current term itself: from Winter
 * 2026-2027, Spring is 2026-2027; from Spring 2026-2027, Winter is 2027-2028.
 *
 * @param {string} season - WINTER or SPRING.
 * @param {{ season: string, academicYear: string }} currentTerm
 */
const projectAcademicYear = (season, currentTerm) =>
  TERM_ORDER.indexOf(season) >= TERM_ORDER.indexOf(currentTerm.season)
    ? currentTerm.academicYear
    : currentTerm.academicYear
        .split("-")
        .map((year) => Number(year) + 1)
        .join("-");

/**
 * The student's bachelor project when it is taken in `term`, otherwise null. The project's rules
 * (no allowance left, the course mix, the eligibility re-check) apply only then (Req 60).
 *
 * @param {{ studentProfile?: { bachelorProject?: { season: string, academicYear: string } } }} student
 * @param {{ season: string, academicYear: string }} term
 */
const projectInTerm = (student, term) => {
  const project = student?.studentProfile?.bachelorProject;
  return project?.season && projectTiming(project, term) === "THIS_TERM" ? project : null;
};

const GERMAN_CODE = /^DE\s/i;
const HUMANITIES_NAME = /^(seminar|introduction to management|project management)$/i;

/**
 * Humanities are German courses, Seminar, Introduction to Management and Project Management
 * (Req 60), found by code and name because the catalogue only marks some of them HUMA.
 *
 * @param {{ code: string, name: string, courseType?: string }} course
 */
const isHumanitiesCourse = (course) =>
  course.courseType === CourseType.HUMA ||
  GERMAN_CODE.test(String(course.code ?? "")) ||
  HUMANITIES_NAME.test(String(course.name ?? "").trim());

/**
 * What is wrong with the courses taken alongside the bachelor project: more than two core courses
 * or more than two humanities (so never more than four courses). Everything that isn't a
 * humanities course counts as core.
 *
 * @param {{ code: string, name: string, courseType?: string }[]} courses - Every course of the schedule.
 * @returns {{ code: string, message: string }[]}
 */
const bachelorCourseIssues = (courses) => {
  const humanities = courses.filter(isHumanitiesCourse);
  const core = courses.filter((course) => !isHumanitiesCourse(course));
  const codes = (list) => list.map((course) => course.code).join(", ");
  const issues = [];
  if (core.length > MAX_CORE_WITH_PROJECT) {
    issues.push({
      code: "BACHELOR_TOO_MANY_CORE",
      message: `With the bachelor project a student may take at most ${MAX_CORE_WITH_PROJECT} core courses; this schedule has ${core.length} (${codes(core)}).`,
    });
  }
  if (humanities.length > MAX_HUMANITIES_WITH_PROJECT) {
    issues.push({
      code: "BACHELOR_TOO_MANY_HUMANITIES",
      message: `With the bachelor project a student may take at most ${MAX_HUMANITIES_WITH_PROJECT} humanities courses; this schedule has ${humanities.length} (${codes(humanities)}).`,
    });
  }
  return issues;
};

/**
 * How a student stands in one course: PASSED once any attempt passed; FAILED when there is a failed
 * attempt and none passed (even if the course is being retaken); NOT_COMPLETED otherwise (never
 * taken, unattended or in progress).
 *
 * @param {string[]} statuses - The student's enrollment statuses in the course.
 * @returns {"PASSED"|"FAILED"|"NOT_COMPLETED"}
 */
const outcomeOf = (statuses = []) => {
  if (statuses.includes(EnrollmentStatus.PASSED)) return "PASSED";
  if (statuses.includes(EnrollmentStatus.FAILED)) return "FAILED";
  return "NOT_COMPLETED";
};

const brief = ({ code, name }) => ({ code, name });
const byCode = (a, b) => a.code.localeCompare(b.code);
const plural = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

/**
 * @param {Object} input
 * @param {{ _id: any, code: string, name: string }[]} input.requiredCourses - The student's
 *   curriculum for semesters 1-6 (without electives).
 * @param {{ _id: any, code: string, name: string }[]} input.englishCourses - The English courses
 *   found in the student's catalogue.
 * @param {Map<string, string[]>} input.statusesByCourse - Course id -> the student's enrollment statuses.
 * @param {string[]} [input.englishCodes] - Every English course that must be complete.
 * @returns {{
 *   isEligible: boolean,
 *   summary: string,
 *   reasons: string[],
 *   english: { code: string, name: string|null, isComplete: boolean, isMissingFromCatalogue?: boolean }[],
 *   failedCourses: { code: string, name: string }[],
 *   notCompletedCourses: { code: string, name: string }[],
 *   completedCount: number,
 *   totalCount: number,
 *   maxFailedAllowed: number,
 * }}
 */
const assessBachelorEligibility = ({
  requiredCourses,
  englishCourses,
  statusesByCourse,
  englishCodes = ENGLISH_COURSE_CODES,
}) => {
  const outcome = (course) => outcomeOf(statusesByCourse.get(String(course._id)));

  // Every English course on the sheet counts. One the catalogue doesn't have for this major can't
  // be completed, so it is reported instead of being quietly left out.
  const english = englishCodes
    .map((code) => {
      const course = englishCourses.find((candidate) => candidate.code === code);
      return course
        ? { ...brief(course), isComplete: outcome(course) === "PASSED" }
        : { code, name: null, isComplete: false, isMissingFromCatalogue: true };
    })
    .sort(byCode);
  const englishIds = new Set(englishCourses.map((course) => String(course._id)));

  // English is judged on its own (never excused), so it stays out of the failed-course allowance.
  const others = requiredCourses.filter((course) => !englishIds.has(String(course._id)));
  const failedCourses = others.filter((course) => outcome(course) === "FAILED").map(brief).sort(byCode);
  const notCompletedCourses = others
    .filter((course) => outcome(course) === "NOT_COMPLETED")
    .map(brief)
    .sort(byCode);

  const incompleteEnglish = english.filter((course) => !course.isComplete && !course.isMissingFromCatalogue);
  const absentEnglish = english.filter((course) => course.isMissingFromCatalogue);
  const reasons = [];
  if (incompleteEnglish.length > 0) {
    reasons.push(`English not complete: ${incompleteEnglish.map((course) => course.code).join(", ")}.`);
  }
  if (absentEnglish.length > 0) {
    reasons.push(
      `${absentEnglish.map((course) => course.code).join(", ")} ${absentEnglish.length === 1 ? "is" : "are"} not in the catalogue for this major, so ${absentEnglish.length === 1 ? "it" : "they"} can't be completed.`,
    );
  }
  if (notCompletedCourses.length > 0) {
    reasons.push(
      `Not completed from semesters 1-${LAST_REQUIRED_SEMESTER}: ${notCompletedCourses.map((course) => course.code).join(", ")}.`,
    );
  }
  if (failedCourses.length > MAX_OUTSTANDING_FAILED_COURSES) {
    reasons.push(
      `${plural(failedCourses.length, "failed course")} from semesters 1-${LAST_REQUIRED_SEMESTER}; at most ${MAX_OUTSTANDING_FAILED_COURSES} are allowed.`,
    );
  }

  const isEligible = reasons.length === 0;
  const totalCount = others.length + english.length;
  const completedCount =
    others.length - failedCourses.length - notCompletedCourses.length + english.filter((c) => c.isComplete).length;

  // The screens show the eligible / not eligible label themselves, so the sentence only adds what
  // that label doesn't say: why not, or on what terms.
  let summary = reasons.join(" ");
  if (isEligible) {
    summary =
      failedCourses.length > 0
        ? `All English courses are complete, and ${plural(failedCourses.length, "failed course")} from semesters 1-${LAST_REQUIRED_SEMESTER} ${failedCourses.length === 1 ? "is" : "are"} within the limit of ${MAX_OUTSTANDING_FAILED_COURSES}.`
        : `Every course of semesters 1-${LAST_REQUIRED_SEMESTER} and all English courses are complete.`;
  }

  return {
    isEligible,
    summary,
    reasons,
    english,
    failedCourses,
    notCompletedCourses,
    completedCount,
    totalCount,
    maxFailedAllowed: MAX_OUTSTANDING_FAILED_COURSES,
  };
};

module.exports = {
  ENGLISH_COURSE_CODES,
  LAST_REQUIRED_SEMESTER,
  MAX_CORE_WITH_PROJECT,
  MAX_HUMANITIES_WITH_PROJECT,
  MAX_OUTSTANDING_FAILED_COURSES,
  assessBachelorEligibility,
  bachelorCourseIssues,
  isHumanitiesCourse,
  outcomeOf,
  projectAcademicYear,
  projectInTerm,
  projectTiming,
};
