/**
 * @file courseEligibility.service.js
 * @description Which of the current term's published offerings an advising
 * student may take, and why not for the rest. Uses the same rules as draft
 * saving (extraHoursRules.eligibilityReasons), so the draft editor can hide or
 * grey out exactly the courses the server would reject.
 */

const mongoose = require("mongoose");
const M = require("../models");
const E = require("../models/enums");
const R = require("./extraHoursRules.service");
const AppError = require("../utils/AppError");
const { getCurrentTerm } = require("../utils/term");

/**
 * @returns {Promise<{ term: {academicYear: string, season: string},
 *   offerings: { offering: string, eligible: boolean, canSave: boolean,
 *   reasons: { code: string, reason: string, blocksSave: boolean }[] }[] }>}
 * @throws {AppError} 400 malformed id, 403 inactive advisor, 404 not an advising student.
 */
const getCourseEligibility = async (actor, studentId) => {
  if (!mongoose.isValidObjectId(studentId)) {
    throw new AppError("Invalid student ID.", 400, "INVALID_STUDENT_ID");
  }
  await R.assertStaff(actor, null);
  const student = await R.studentFor(studentId, null);
  const term = await getCurrentTerm();

  const [offerings, enrollments] = await Promise.all([
    M.CourseOffering.find({
      term: term._id,
      publicationStatus: E.PublicationStatus.PUBLISHED,
    }).lean(),
    M.CourseEnrollment.find({ student: student._id })
      .select("course status")
      .lean(),
  ]);
  const courses = await M.Course.find({
    _id: { $in: offerings.map((o) => o.course) },
  }).lean();
  const courseById = new Map(courses.map((c) => [String(c._id), c]));
  const passed = new Set(
    enrollments
      .filter((e) => e.status === E.EnrollmentStatus.PASSED)
      .map((e) => String(e.course)),
  );
  // Mandatory retakes are always allowed, as when the draft is saved.
  const mandatory = await R.mandatoryCourseIds(student, term, enrollments, null);
  const prereqCodes = await R.prerequisiteCodes(courses, null);

  return {
    term: { academicYear: term.academicYear, season: term.season },
    offerings: offerings
      .filter((o) => courseById.has(String(o.course)))
      .map((o) => {
        const reasons = (
          mandatory.has(String(o.course))
            ? []
            : R.eligibilityReasons(
                student,
                term,
                courseById.get(String(o.course)),
                o,
                passed,
                prereqCodes,
              )
        ).map(({ code, reason }) => ({
          code,
          reason,
          // false would mean the course can still be saved in a draft and only
          // blocks marking it ready; every course-level reason blocks today.
          blocksSave: !R.DRAFT_SAVE_ALLOWED.has(code),
        }));
        return {
          offering: String(o._id),
          eligible: reasons.length === 0,
          canSave: reasons.every((r) => !r.blocksSave),
          reasons,
        };
      }),
  };
};

module.exports = { getCourseEligibility };
