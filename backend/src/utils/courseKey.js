/**
 * @file courseKey.js
 * @description The rule for "the same course", shared by the CSV import and the
 * catalogue CRUD so the two can't drift. The database key is
 * (code, majors, recommendedSemester) and `majors` is an array, so two courses
 * collide when they have the same code and semester and share at least one
 * major (CS+DMET collides with CS).
 */

/** Trims, collapses inner spaces and upper-cases a course code. */
const normalizeCode = (code) => code.trim().replace(/\s+/g, " ").toUpperCase();

/** True when the two major lists have at least one major in common. */
const sharesMajor = (a, b) => a.some((major) => b.includes(major));

/**
 * The courses a candidate would collide with.
 * @param {{ code: string, recommendedSemester: number, majors: string[] }} candidate
 * @param {Array<{ code: string, recommendedSemester: number, majors: string[] }>} courses
 */
const findExistingMatches = (candidate, courses) =>
  courses.filter(
    (course) =>
      course.code === candidate.code &&
      course.recommendedSemester === candidate.recommendedSemester &&
      sharesMajor(course.majors, candidate.majors),
  );

/** "CSEN 501 (CS/DMET, semester 5)", for error messages. */
const describeCourse = (course) =>
  `${course.code} (${course.majors.join("/")}, semester ${course.recommendedSemester})`;

module.exports = { normalizeCode, sharesMajor, findExistingMatches, describeCourse };
