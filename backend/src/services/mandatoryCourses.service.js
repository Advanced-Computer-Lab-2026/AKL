/**
 * @file mandatoryCourses.service.js
 * @description Req 45: an advising student's failed and unattended courses as
 * mandatory-course candidates, for advisors and coordinators building the
 * draft schedule. SchemaPlan.md decision log row 45: derived from
 * `courseEnrollments.status IN (FAILED, UNATTENDED)`; section 3.5 RULES:
 * "failed + unattended = mandatory candidates". Nothing is stored.
 *
 * A course stops being a candidate once the student has a PASSED or
 * IN_PROGRESS enrollment in it (passed on a retake, or retaking it now).
 *
 * Removals: a candidate is mandatory unless a coordinator approved a removal
 * request for it this term (mandatoryRemoval.service.js). A pending or
 * rejected request leaves the course mandatory and is returned as
 * `removalRequest`.
 */

const { CourseEnrollment, MandatoryRemovalRequest } = require("../models");
const { EnrollmentStatus, RequestStatus } = require("../models/enums");
const { creditHoursOf } = require("../utils/creditHours");
const { getCurrentTerm } = require("../utils/term");
const { findAdvisingStudent } = require("./academicHistory.service");

const CANDIDATE_STATUSES = Object.freeze([
  EnrollmentStatus.FAILED,
  EnrollmentStatus.UNATTENDED,
]);

/** A PASSED or IN_PROGRESS enrollment clears the course from the candidates. */
const CLEARING_STATUSES = Object.freeze([
  EnrollmentStatus.PASSED,
  EnrollmentStatus.IN_PROGRESS,
]);

/**
 * The student's removal requests for the current term, latest first, by course id. Empty when
 * no term has started yet.
 *
 * @returns {Promise<Map<string, { id: string, reason: string, status: string }>>}
 */
const loadRemovalRequests = async (studentId) => {
  let term;
  try {
    term = await getCurrentTerm();
  } catch (err) {
    if (err.code === "NO_ACTIVE_TERM") return new Map();
    throw err;
  }
  const requests = await MandatoryRemovalRequest.find({ student: studentId, term: term._id })
    .sort({ createdAt: -1, _id: -1 })
    .lean();
  const byCourse = new Map();
  for (const request of requests) {
    const key = String(request.course);
    // The latest request wins, except an approval, which always stands.
    const kept = byCourse.get(key);
    if (!kept || (kept.status !== RequestStatus.APPROVED && request.status === RequestStatus.APPROVED)) {
      byCourse.set(key, { id: String(request._id), reason: request.reason, status: request.status });
    }
  }
  return byCourse;
};

const termStart = (enrollment) =>
  enrollment.term?.termStart ? new Date(enrollment.term.termStart).getTime() : 0;

/** The most recently recorded sitting of an attempt, or null. */
const finalResult = (results = []) => {
  if (results.length === 0) return null;
  const latest = results.reduce((last, result) =>
    new Date(result.recordedAt) >= new Date(last.recordedAt) ? result : last,
  );
  return { grade: latest.grade, gradePoints: latest.gradePoints, sitting: latest.sitting };
};

/**
 * @param {import("mongoose").Types.ObjectId|string} studentId - An ADVISING student's user id.
 * @returns {Promise<Object>} `{ student, mandatoryCourses, totalCreditHours }`
 * @throws {AppError} 400 malformed id, 404 when the id isn't an advising student.
 */
const getMandatoryCourses = async (studentId) => {
  const user = await findAdvisingStudent(studentId);
  const removals = await loadRemovalRequests(user._id);

  const enrollments = await CourseEnrollment.find({ student: user._id })
    .select("course term status results")
    .populate({
      path: "course",
      select: "code name lectureHours tutorialHours labHours offeringSeasons prerequisites",
      populate: { path: "prerequisites", select: "code name" },
    })
    .populate({ path: "term", select: "academicYear season termStart" })
    .lean();

  // An enrollment whose course was deleted can't be shown or scheduled.
  const valid = enrollments.filter((enrollment) => enrollment.course);

  const cleared = new Set(
    valid
      .filter((enrollment) => CLEARING_STATUSES.includes(enrollment.status))
      .map((enrollment) => String(enrollment.course._id)),
  );

  const byCourse = new Map();
  valid
    .filter(
      (enrollment) =>
        CANDIDATE_STATUSES.includes(enrollment.status) &&
        !cleared.has(String(enrollment.course._id)),
    )
    .sort((a, b) => termStart(a) - termStart(b))
    .forEach((enrollment) => {
      const id = String(enrollment.course._id);
      if (!byCourse.has(id)) byCourse.set(id, { course: enrollment.course, attempts: [] });
      byCourse.get(id).attempts.push({
        term: enrollment.term
          ? { academicYear: enrollment.term.academicYear, season: enrollment.term.season }
          : null,
        status: enrollment.status,
        result: finalResult(enrollment.results),
      });
    });

  const mandatoryCourses = [...byCourse.values()]
    .filter(({ course }) => removals.get(String(course._id))?.status !== RequestStatus.APPROVED)
    .map(({ course, attempts }) => ({
      courseId: String(course._id),
      courseCode: course.code,
      name: course.name,
      creditHours: creditHoursOf(course),
      offeringSeasons: course.offeringSeasons,
      prerequisites: (course.prerequisites ?? []).filter(Boolean).map((prerequisite) => ({
        courseId: String(prerequisite._id),
        courseCode: prerequisite.code,
        name: prerequisite.name,
      })),
      latestStatus: attempts[attempts.length - 1].status,
      attempts,
      removalRequest: removals.get(String(course._id)) ?? null,
    }))
    .sort((a, b) => a.courseCode.localeCompare(b.courseCode));

  return {
    student: {
      id: String(user._id),
      fullName: user.fullName,
      studentId: user.studentProfile.studentId,
      major: user.studentProfile.major,
    },
    /** The advisor currently assigned to the student: the only one who may request removals. */
    advisorId: (() => {
      const advisor = (user.studentProfile.advisorHistory ?? []).find((entry) => !entry.endedAt)?.advisor;
      return advisor ? String(advisor._id ?? advisor) : null;
    })(),
    mandatoryCourses,
    totalCreditHours: mandatoryCourses.reduce((sum, course) => sum + course.creditHours, 0),
  };
};

module.exports = { getMandatoryCourses };
