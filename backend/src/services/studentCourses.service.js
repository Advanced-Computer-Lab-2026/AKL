/**
 * @file studentCourses.service.js
 * @description Req 32: a student's registered courses for the current term,
 * derived from their schedule (SchemaPlan.md decision log, row 32).
 */

const { Course, Schedule } = require("../models");
const {
  AdvisingWorkflowStatus,
  NormalWorkflowStatus,
  ScheduleType,
  StudentType,
} = require("../models/enums");
const { getCurrentTerm } = require("./term.service");

/**
 * Why the course list is empty. `null` when courses are returned.
 * @enum {string}
 */
const EMPTY_REASON = Object.freeze({
  NO_TERM: "NO_TERM",
  NO_SCHEDULE: "NO_SCHEDULE",
  NOT_FINALIZED: "NOT_FINALIZED",
  EMPTY: "EMPTY",
});

/**
 * THE visibility rule for "registered courses": which schedules count, by
 * scheduleType and workflowStatus. Explicit lists on purpose (never >=
 * comparisons on the enum) and the only place this rule lives.
 *
 * - STANDARD (normal students): visible in every normal workflow status; the
 *   course set is the same throughout swaps.
 * - ADVISING: visible ONLY once PROCESSED. Drafts, review-ready, pending,
 *   not-started and reopened schedules stay hidden.
 *
 * Product interpretation, being confirmed with the Product Manager. Change the
 * ADVISING list here if it changes. Any status not listed is hidden.
 */
const REGISTERED_COURSES_VISIBILITY = Object.freeze({
  [ScheduleType.STANDARD]: Object.freeze([
    NormalWorkflowStatus.SCHEDULE_ASSIGNED,
    NormalWorkflowStatus.SWAP_REQUEST_OPEN,
    NormalWorkflowStatus.SWAP_COMPLETED,
    NormalWorkflowStatus.SWAP_WITHDRAWN,
    NormalWorkflowStatus.SWAP_EXPIRED,
  ]),
  [ScheduleType.ADVISING]: Object.freeze([AdvisingWorkflowStatus.PROCESSED]),
});

/**
 * @param {{ scheduleType: string, workflowStatus: string }} schedule
 * @returns {boolean}
 */
const isScheduleVisible = (schedule) =>
  REGISTERED_COURSES_VISIBILITY[schedule.scheduleType]?.includes(
    schedule.workflowStatus,
  ) ?? false;

const toResponse = (term, courses, emptyReason) => ({
  term: term ? { academicYear: term.academicYear, season: term.season } : null,
  courses,
  totalCreditHours: courses.reduce((sum, course) => sum + course.creditHours, 0),
  emptyReason,
});

/**
 * Loads the courses a schedule points to, in one query. Code, name and credit
 * hours are read live from `courses`; the schedule only stores references.
 * Duplicate entries count once, entries whose course no longer exists are
 * skipped, and courses marked isAvailable: false (soft delete) are kept.
 *
 * @param {Array<{ course: unknown }>} entries - Schedule entries.
 * @returns {Promise<Array<{ courseCode: string, name: string, creditHours: number }>>}
 */
const loadCourses = async (entries) => {
  const courseIds = [
    ...new Set(entries.map((entry) => String(entry.course))),
  ];
  if (courseIds.length === 0) return [];

  const found = await Course.find({ _id: { $in: courseIds } })
    .select("code name creditHours")
    .lean();

  const seen = new Set();
  return found
    .filter((course) => {
      const id = String(course._id);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .map((course) => ({
      courseCode: course.code,
      name: course.name,
      creditHours: course.creditHours,
    }))
    .sort((a, b) => a.courseCode.localeCompare(b.courseCode));
};

/**
 * Registered courses, their credit hours and the total for one student. The
 * total is always computed here from the listed courses and never stored.
 *
 * @param {Object} params
 * @param {import("mongoose").Types.ObjectId|string} params.studentId - From the JWT, never from the request.
 * @param {string} [params.studentType] - StudentType value of the logged-in student.
 * @returns {Promise<{ term: { academicYear: string, season: string } | null, courses: Array<{ courseCode: string, name: string, creditHours: number }>, totalCreditHours: number, emptyReason: string | null }>}
 */
const getRegisteredCourses = async ({ studentId, studentType }) => {
  const term = await getCurrentTerm();
  if (!term) return toResponse(null, [], EMPTY_REASON.NO_TERM);

  // Always scoped to the CURRENT term (unique per student and term), so a
  // schedule from an earlier term can never show up here.
  const schedule = await Schedule.findOne({ student: studentId, term: term._id })
    .select("scheduleType workflowStatus entries.course")
    .lean();

  if (!schedule || !isScheduleVisible(schedule)) {
    const reason =
      studentType === StudentType.ADVISING
        ? EMPTY_REASON.NOT_FINALIZED
        : EMPTY_REASON.NO_SCHEDULE;
    return toResponse(term, [], reason);
  }

  const courses = await loadCourses(schedule.entries ?? []);
  return toResponse(term, courses, courses.length ? null : EMPTY_REASON.EMPTY);
};

module.exports = {
  EMPTY_REASON,
  REGISTERED_COURSES_VISIBILITY,
  getRegisteredCourses,
};
