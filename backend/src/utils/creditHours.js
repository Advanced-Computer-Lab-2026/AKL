/**
 * @file creditHours.js
 * @description A course's credit hours, and the per-term hour allowance rules.
 * Applying the allowance to a student's schedule lives in extraHoursRules.service.js.
 */

const { AcademicStanding } = require("../models/enums");

/** Lecture + tutorial + lab hours of a course (document or lean object). */
const creditHoursOf = (course) => (course.lectureHours ?? 0) + (course.tutorialHours ?? 0) + (course.labHours ?? 0);

/** On the GUC scale a higher GPA is worse: probation starts at 3.70. */
const PROBATION_GPA = 3.7;

/**
 * The standard hours a student may take in a term, by semester: 34 for semesters 3-4, 30 for 5-6,
 * 28 for 7 and 24 from 8 onward. The requirements define none for semesters 1-2 (null).
 */
const standardAllowanceFor = (semester) => {
  if (semester >= 8) return 24;
  if (semester === 7) return 28;
  if (semester >= 5) return 30;
  if (semester >= 3) return 34;
  return null;
};

/** Probation students get 25% fewer hours than the standard, any decimal rounded up. */
const probationAllowanceFor = (standard) => Math.ceil(standard * 0.75);

/** Probation by academic standing, or by a GPA at or above the threshold. */
const isOnProbation = (profile) =>
  profile.academicStanding === AcademicStanding.PROBATION || profile.gpa >= PROBATION_GPA;

module.exports = { PROBATION_GPA, creditHoursOf, isOnProbation, probationAllowanceFor, standardAllowanceFor };
