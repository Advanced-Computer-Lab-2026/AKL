/**
 * @file creditHours.js
 * @description A course's credit hours and the per-term cap on an advising student's schedule.
 */

/** Hours an advising student may take in a term; a coordinator can approve more per schedule (`approvedExtraHours`). */
const MAX_TERM_CREDIT_HOURS = 30;

/** Lecture + tutorial + lab hours of a course (document or lean object). */
const creditHoursOf = (course) => (course.lectureHours ?? 0) + (course.tutorialHours ?? 0) + (course.labHours ?? 0);

module.exports = { MAX_TERM_CREDIT_HOURS, creditHoursOf };
