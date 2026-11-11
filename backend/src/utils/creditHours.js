/**
 * @file creditHours.js
 * @description A course's credit hours. The per-student limit lives in extraHoursRules.service.js.
 */

/** Lecture + tutorial + lab hours of a course (document or lean object). */
const creditHoursOf = (course) => (course.lectureHours ?? 0) + (course.tutorialHours ?? 0) + (course.labHours ?? 0);

module.exports = { creditHoursOf };
