/**
 * @file bachelorProject.js
 * @description Req 59: who may take the bachelor project. Pure: the service loads the courses and
 * the student's enrollments and passes them in.
 *
 * The rule (requirement sheet, Req 59): complete every course of semesters 1-6 and every English
 * course, RPW included. A student with only one or two failed courses from semesters 1-6 stays
 * eligible when all the English courses are complete.
 */

const { CourseType, EnrollmentStatus } = require("../models/enums");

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
 * @param {{ _id: any, code: string, name: string }[]} input.englishCourses - The English courses in
 *   the student's catalogue.
 * @param {Map<string, string[]>} input.statusesByCourse - Course id -> the student's enrollment statuses.
 * @returns {{
 *   isEligible: boolean,
 *   summary: string,
 *   reasons: string[],
 *   english: { code: string, name: string, isComplete: boolean }[],
 *   failedCourses: { code: string, name: string }[],
 *   notCompletedCourses: { code: string, name: string }[],
 *   completedCount: number,
 *   totalCount: number,
 *   maxFailedAllowed: number,
 * }}
 */
const assessBachelorEligibility = ({ requiredCourses, englishCourses, statusesByCourse }) => {
  const outcome = (course) => outcomeOf(statusesByCourse.get(String(course._id)));

  const english = englishCourses
    .map((course) => ({ ...brief(course), isComplete: outcome(course) === "PASSED" }))
    .sort(byCode);
  const englishIds = new Set(englishCourses.map((course) => String(course._id)));

  // English is judged on its own (never excused), so it stays out of the failed-course allowance.
  const others = requiredCourses.filter((course) => !englishIds.has(String(course._id)));
  const failedCourses = others.filter((course) => outcome(course) === "FAILED").map(brief).sort(byCode);
  const notCompletedCourses = others
    .filter((course) => outcome(course) === "NOT_COMPLETED")
    .map(brief)
    .sort(byCode);

  const missingEnglish = english.filter((course) => !course.isComplete);
  const reasons = [];
  if (missingEnglish.length > 0) {
    reasons.push(`English not complete: ${missingEnglish.map((course) => course.code).join(", ")}.`);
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

  let summary = "Not eligible yet.";
  if (isEligible) {
    summary =
      failedCourses.length > 0
        ? `Eligible: all English courses are complete, and ${plural(failedCourses.length, "failed course")} from semesters 1-${LAST_REQUIRED_SEMESTER} ${failedCourses.length === 1 ? "is" : "are"} within the limit of ${MAX_OUTSTANDING_FAILED_COURSES}.`
        : `Eligible: every course of semesters 1-${LAST_REQUIRED_SEMESTER} and all English courses are complete.`;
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
};
