/**
 * @file academicHistory.service.js
 * @description Req 40: an advising student's academic history, organized into
 * completed courses (with grades), current courses and remaining courses.
 *
 * Sources (SchemaPlan.md section 3.5, decision log row 40):
 * - completed courses: PASSED / FAILED `courseEnrollments` for the student.
 * - current courses: the courses the student is enrolled in this term, i.e.
 *   their registered courses (Req 32's schedule rule, shared via
 *   studentCourses.service.js). IN_PROGRESS enrollments are not used.
 * - GPA and completed hours: stored on `studentProfile` (gpa, completedCreditHours).
 * - remaining courses: derived, never stored. The curriculum (every available
 *   course in the student's faculty and major) minus every PASSED course and
 *   every enrolled course. So courses not taken yet, FAILED and UNATTENDED
 *   courses are all remaining.
 */

const mongoose = require("mongoose");
const { Course, CourseEnrollment, User } = require("../models");
const { EnrollmentStatus, Faculty, Role, StudentType } = require("../models/enums");
const AppError = require("../utils/AppError");
const { findVisibleCurrentSchedule } = require("./studentCourses.service");

/**
 * Enrollments in these statuses are finished attempts shown with a grade.
 * UNATTENDED is not one: the student never completed the course, so it only
 * appears under remaining courses.
 */
const COMPLETED_STATUSES = Object.freeze([
  EnrollmentStatus.PASSED,
  EnrollmentStatus.FAILED,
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

/** Courses store lecture, tutorial and lab hours; their total is the credit hours. */
const totalHours = (course) =>
  (course.lectureHours ?? 0) + (course.tutorialHours ?? 0) + (course.labHours ?? 0);

const toRemainingCourse = (course) => ({
  ...toCourseSummary(course),
  creditHours: totalHours(course),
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
    // The student's curriculum: their faculty and major, still in the catalogue.
    // Both fields default to MET, so a missing faculty is MET (same as the models).
    Course.find({
      faculty: profile.faculty ?? Faculty.MET,
      majors: profile.major,
      isAvailable: true,
    })
      .select("code name lectureHours tutorialHours labHours courseType recommendedSemester offeringSeasons prerequisites")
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

  // Enrolled (registered) courses, Req 32: the current-term schedule, under
  // the same visibility rule as the student's own "My courses" page.
  const { term: currentTerm, schedule, isVisible } = await findVisibleCurrentSchedule(user._id);
  const enrolledIds = isVisible
    ? [...new Set((schedule.entries ?? []).map((entry) => String(entry.course)))]
    : [];
  const enrolled = enrolledIds.length
    ? await Course.find({ _id: { $in: enrolledIds } }).select("code name lectureHours tutorialHours labHours").lean()
    : [];

  const currentCourses = enrolled
    .map((course) => ({
      ...toCourseSummary(course),
      creditHours: totalHours(course),
      term: toTerm(currentTerm),
    }))
    .sort((a, b) => a.courseCode.localeCompare(b.courseCode));

  // Passed and enrolled courses are not remaining.
  const takenCourseIds = new Set([
    ...valid
      .filter((enrollment) => enrollment.status === EnrollmentStatus.PASSED)
      .map((enrollment) => String(enrollment.course._id)),
    ...currentCourses.map((course) => course.courseId),
  ]);

  // Not yet taken, failed or unattended: everything not passed and not in progress.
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
