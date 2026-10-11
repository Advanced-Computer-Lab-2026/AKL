/**
 * @file transcript.service.js
 * @description Req 41: an advising student's transcript for one attended
 * academic year. SchemaPlan.md decision log row 41: `courseEnrollments.results`
 * grouped by `term.academicYear` and sitting.
 */

const { AcademicTerm, CourseEnrollment } = require("../models");
const { ExamSitting, Season } = require("../models/enums");
const AppError = require("../utils/AppError");
const { findAdvisingStudent } = require("./academicHistory.service");

/** "2025-2026", the format stored in academicTerms.academicYear. */
const ACADEMIC_YEAR_PATTERN = /^\d{4}-\d{4}$/;

const SEASON_ORDER = Object.freeze([Season.WINTER, Season.SPRING, Season.SUMMER]);
const SITTING_ORDER = Object.freeze([
  ExamSitting.REGULAR,
  ExamSitting.FIRST_MAKEUP,
  ExamSitting.SECOND_MAKEUP,
]);

const toStudent = (user) => ({
  id: String(user._id),
  fullName: user.fullName,
  studentId: user.studentProfile.studentId,
  major: user.studentProfile.major,
});

/**
 * The academic years the student attended: every year with at least one
 * enrollment, oldest first. Enrollments whose course was deleted are skipped,
 * like in the transcript itself, so they can't add a year with nothing in it.
 *
 * @param {import("mongoose").Types.ObjectId|string} studentId - User id of the student.
 * @returns {Promise<{ student: Object, academicYears: string[] }>}
 */
const getTranscriptYears = async (studentId) => {
  const user = await findAdvisingStudent(studentId);

  const enrollments = await CourseEnrollment.find({ student: user._id })
    .select("course term")
    .populate({ path: "course", select: "_id" })
    .populate({ path: "term", select: "academicYear" })
    .lean();

  const academicYears = [
    ...new Set(
      enrollments
        .filter((enrollment) => enrollment.course)
        .map((enrollment) => enrollment.term?.academicYear)
        .filter(Boolean),
    ),
  ].sort();

  return { student: toStudent(user), academicYears };
};

/**
 * Groups one term's enrollments by sitting. Only sittings with at least one
 * recorded result are returned, so makeups appear only where applicable.
 */
const toSittings = (enrollments) =>
  SITTING_ORDER.map((sitting) => ({
    sitting,
    courses: enrollments
      .flatMap((enrollment) =>
        (enrollment.results ?? [])
          .filter((result) => result.sitting === sitting)
          .map((result) => ({
            courseId: String(enrollment.course._id),
            courseCode: enrollment.course.code,
            name: enrollment.course.name,
            creditHours: enrollment.creditHours,
            grade: result.grade,
            gradePoints: result.gradePoints,
            passed: result.passed,
          })),
      )
      .sort((a, b) => a.courseCode.localeCompare(b.courseCode)),
  })).filter((group) => group.courses.length > 0);

/**
 * The transcript of one attended academic year: Winter, Spring and Summer
 * terms, each with its regular, first-makeup and second-makeup results.
 * Terms without any recorded result (e.g. still in progress) are left out.
 *
 * @param {import("mongoose").Types.ObjectId|string} studentId - User id of the student.
 * @param {string} academicYear - e.g. "2025-2026".
 * @returns {Promise<{ student: Object, academicYear: string, terms: Array<{ season: string, sittings: Array }> }>}
 * @throws {AppError} 400 for a malformed year, 404 when the student didn't attend it.
 */
const getTranscript = async (studentId, academicYear) => {
  if (!ACADEMIC_YEAR_PATTERN.test(academicYear)) {
    throw new AppError("Invalid academic year.", 400, "INVALID_ACADEMIC_YEAR");
  }

  const user = await findAdvisingStudent(studentId);

  const terms = await AcademicTerm.find({ academicYear }).select("season").lean();
  const enrollments = terms.length
    ? await CourseEnrollment.find({
        student: user._id,
        term: { $in: terms.map((term) => term._id) },
      })
        .select("course term creditHours results")
        .populate({ path: "course", select: "code name" })
        .lean()
    : [];

  if (enrollments.length === 0) {
    throw new AppError(
      "No transcript found for this academic year.",
      404,
      "TRANSCRIPT_NOT_FOUND",
    );
  }

  const seasonByTermId = new Map(terms.map((term) => [String(term._id), term.season]));
  // An enrollment whose course was deleted can't be shown.
  const valid = enrollments.filter((enrollment) => enrollment.course);

  return {
    student: toStudent(user),
    academicYear,
    terms: SEASON_ORDER.map((season) => ({
      season,
      sittings: toSittings(
        valid.filter((enrollment) => seasonByTermId.get(String(enrollment.term)) === season),
      ),
    })).filter((term) => term.sittings.length > 0),
  };
};

module.exports = { getTranscriptYears, getTranscript };
