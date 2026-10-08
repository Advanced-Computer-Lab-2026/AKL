/**
 * @file academicHistory.service.js
 * @description Req 40: an advising student's academic history, organized into
 * completed courses (with grades), current courses and remaining courses.
 *
 * Sources (SchemaPlan.md section 3.5, decision log row 40):
 * - completed / current courses: `courseEnrollments` for the student.
 * - GPA and completed hours: stored on `studentProfile` (gpa, completedCreditHours).
 * - remaining courses: derived, never stored. Curriculum courses for the
 *   student's major minus every course with a PASSED or IN_PROGRESS enrollment.
 *   FAILED and UNATTENDED courses therefore stay in the remaining list.
 */

const mongoose = require("mongoose");
const { Course, CourseEnrollment, User } = require("../models");
const { EnrollmentStatus, Role, StudentType } = require("../models/enums");
const AppError = require("../utils/AppError");

/** Enrollments in these statuses take a course off the remaining list. */
const TAKEN_STATUSES = Object.freeze([
  EnrollmentStatus.PASSED,
  EnrollmentStatus.IN_PROGRESS,
]);

/** Enrollments in these statuses are finished attempts shown with a grade. */
const COMPLETED_STATUSES = Object.freeze([
  EnrollmentStatus.PASSED,
  EnrollmentStatus.FAILED,
  EnrollmentStatus.UNATTENDED,
]);

const studentNotFound = () =>
  new AppError("Student not found.", 404, "STUDENT_NOT_FOUND");

const toTerm = (term) =>
  term ? { academicYear: term.academicYear, season: term.season } : null;

const toCourseSummary = (course) => ({
  courseId: String(course._id),
  courseCode: course.code,
  name: course.name,
});

/**
 * The final result of an enrollment is its most recently recorded sitting
 * (a makeup replaces the regular sitting). Null when nothing is recorded yet.
 */
const finalResult = (results = []) => {
  if (results.length === 0) return null;
  const latest = results.reduce((last, result) =>
    new Date(result.recordedAt) >= new Date(last.recordedAt) ? result : last,
  );
  return {
    grade: latest.grade,
    gradePoints: latest.gradePoints,
    sitting: latest.sitting,
  };
};

/** Oldest term first, then course code. Enrollments without a term go last. */
const byTermThenCode = (a, b) => {
  const aStart = a.term?.termStart ? new Date(a.term.termStart).getTime() : Infinity;
  const bStart = b.term?.termStart ? new Date(b.term.termStart).getTime() : Infinity;
  if (aStart !== bStart) return aStart - bStart;
  return a.course.code.localeCompare(b.course.code);
};

const toEnrollment = (enrollment) => ({
  ...toCourseSummary(enrollment.course),
  creditHours: enrollment.creditHours,
  term: toTerm(enrollment.term),
});

const toRemainingCourse = (course) => ({
  ...toCourseSummary(course),
  creditHours: course.creditHours,
  courseType: course.courseType,
  recommendedSemester: course.recommendedSemester,
  offeringSeasons: course.offeringSeasons,
  prerequisites: (course.prerequisites ?? []).filter(Boolean).map(toCourseSummary),
});

const getCurrentAdvisor = (advisorHistory = []) => {
  const advisor = advisorHistory.find((entry) => !entry.endedAt)?.advisor;
  return advisor?.email
    ? { id: String(advisor._id), fullName: advisor.fullName, email: advisor.email }
    : null;
};

/**
 * Loads an ADVISING student by user id (advisorHistory.advisor populated).
 * Shared by the academic history (Req 40) and the transcript (Req 41).
 *
 * @param {import("mongoose").Types.ObjectId|string} studentId - User id of the student.
 * @returns {Promise<Object>} Lean user document.
 * @throws {AppError} 400 for a malformed id, 404 when no advising student has this id.
 */
const findAdvisingStudent = async (studentId) => {
  if (!mongoose.isValidObjectId(studentId)) {
    throw new AppError("Invalid student ID.", 400, "INVALID_STUDENT_ID");
  }

  const user = await User.findOne({
    _id: studentId,
    role: Role.STUDENT,
    "studentProfile.studentType": StudentType.ADVISING,
  })
    .select("fullName email studentProfile")
    .populate({ path: "studentProfile.advisorHistory.advisor", select: "fullName email" })
    .lean();
  if (!user) throw studentNotFound();
  return user;
};

/**
 * Builds the academic history of one ADVISING student. Callers are responsible
 * for deciding whether the requester may see this student (see the routes).
 *
 * @param {import("mongoose").Types.ObjectId|string} studentId - User id of the student.
 * @returns {Promise<Object>} `{ student, completedCourses, currentCourses, remainingCourses }`
 * @throws {AppError} 400 for a malformed id, 404 when no advising student has this id.
 */
const getAcademicHistory = async (studentId) => {
  const user = await findAdvisingStudent(studentId);
  const profile = user.studentProfile;

  const [enrollments, curriculum] = await Promise.all([
    CourseEnrollment.find({ student: user._id })
      .select("course term status creditHours results")
      .populate({ path: "course", select: "code name" })
      .populate({ path: "term", select: "academicYear season termStart" })
      .lean(),
    Course.find({ majors: profile.major, isAvailable: true })
      .select("code name creditHours courseType recommendedSemester offeringSeasons prerequisites")
      .populate({ path: "prerequisites", select: "code name" })
      .lean(),
  ]);

  // An enrollment whose course was deleted can't be shown or matched.
  const valid = enrollments.filter((enrollment) => enrollment.course).sort(byTermThenCode);

  const completedCourses = valid
    .filter((enrollment) => COMPLETED_STATUSES.includes(enrollment.status))
    .map((enrollment) => ({
      ...toEnrollment(enrollment),
      status: enrollment.status,
      result: finalResult(enrollment.results),
    }));

  const currentCourses = valid
    .filter((enrollment) => enrollment.status === EnrollmentStatus.IN_PROGRESS)
    .map(toEnrollment);

  const takenCourseIds = new Set(
    valid
      .filter((enrollment) => TAKEN_STATUSES.includes(enrollment.status))
      .map((enrollment) => String(enrollment.course._id)),
  );

  const remainingCourses = curriculum
    .filter((course) => !takenCourseIds.has(String(course._id)))
    .sort(
      (a, b) =>
        a.recommendedSemester - b.recommendedSemester || a.code.localeCompare(b.code),
    )
    .map(toRemainingCourse);

  return {
    student: {
      id: String(user._id),
      fullName: user.fullName,
      email: user.email,
      studentId: profile.studentId,
      major: profile.major,
      currentSemester: profile.currentSemester,
      gpa: profile.gpa ?? null,
      completedCreditHours: profile.completedCreditHours ?? 0,
      advisor: getCurrentAdvisor(profile.advisorHistory),
    },
    completedCourses,
    currentCourses,
    remainingCourses,
  };
};

module.exports = { findAdvisingStudent, getAcademicHistory };
