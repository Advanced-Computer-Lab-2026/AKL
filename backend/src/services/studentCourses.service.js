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
  [ScheduleType.ADVISING]: Object.freeze([
    AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW,
    AdvisingWorkflowStatus.AWAITING_PAYMENT_CHOICE,
    AdvisingWorkflowStatus.DEFERRED_TO_NEXT_INSTALLMENT,
    AdvisingWorkflowStatus.READY_TO_PROCESS,
    AdvisingWorkflowStatus.PROCESSED,
  ]),
});

/**
 * @param {{ scheduleType: string, workflowStatus: string }} schedule
 * @returns {boolean}
 */
const isScheduleVisible = (schedule) =>
  REGISTERED_COURSES_VISIBILITY[schedule.scheduleType]?.includes(
    schedule.workflowStatus,
  ) ?? false;

/**
 * The student's schedule for the CURRENT term, and whether it counts as
 * registered under REGISTERED_COURSES_VISIBILITY. Shared by Req 32 (course
 * list) and Req 33 (course details) so both always agree. Always scoped to the
 * current term (unique per student and term): a schedule from an earlier term
 * can never be used.
 *
 * @param {import("mongoose").Types.ObjectId|string} studentId - From the JWT.
 * @returns {Promise<{ term: Object|null, schedule: Object|null, isVisible: boolean }>}
 */
const findVisibleCurrentSchedule = async (studentId) => {
  const term = await getCurrentTerm();
  if (!term) return { term: null, schedule: null, isVisible: false };

  const schedule = await Schedule.findOne({ student: studentId, term: term._id })
    .select("term scheduleType workflowStatus entries")
    .lean();

  return {
    term,
    schedule,
    isVisible: Boolean(schedule) && isScheduleVisible(schedule),
  };
};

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
 * @returns {Promise<Array<{ courseId: string, courseCode: string, name: string, creditHours: number }>>}
 */
const loadCourses = async (entries) => {
  const courseIds = [
    ...new Set(entries.map((entry) => String(entry.course))),
  ];
  if (courseIds.length === 0) return [];

  const found = await Course.find({ _id: { $in: courseIds } })
    .select("code name lectureHours tutorialHours labHours")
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
      courseId: String(course._id),
      courseCode: course.code,
      name: course.name,
      creditHours: (course.lectureHours ?? 0) + (course.tutorialHours ?? 0) + (course.labHours ?? 0),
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
  const { term, schedule, isVisible } =
    await findVisibleCurrentSchedule(studentId);
  if (!term) return toResponse(null, [], EMPTY_REASON.NO_TERM);

  if (!isVisible) {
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
  isScheduleVisible,
  EMPTY_REASON,
  REGISTERED_COURSES_VISIBILITY,
  findVisibleCurrentSchedule,
  getRegisteredCourses,
};
