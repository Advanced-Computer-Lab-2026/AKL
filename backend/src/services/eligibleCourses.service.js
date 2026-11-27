/**
 * @file eligibleCourses.service.js
 * @description The non-mandatory courses an advising student may take in the current term.
 *
 * Eligible = a published offering this term of a course that is in the student's faculty and
 * major, recommended for their current semester or an earlier one, offered in the term's season,
 * not already passed, and with every prerequisite passed. Mandatory courses are listed
 * separately (mandatoryCourses.service.js), so they are left out.
 */

const { CourseEnrollment, CourseOffering, Schedule } = require("../models");
const { EnrollmentStatus, Faculty } = require("../models/enums");
const { creditHoursOf } = require("../utils/creditHours");
const { getCurrentTerm } = require("../utils/term");
const { findAdvisingStudent } = require("./academicHistory.service");
const { getMandatoryCourses } = require("./mandatoryCourses.service");

/**
 * @param {{ _id: any, studentProfile: Object }} student
 * @param {{ _id: any, season: string }} term
 * @returns {Promise<{ offering: Object, course: Object }[]>} Every eligible offering, mandatory courses included.
 */
const findEligibleOfferings = async (student, term) => {
  const { major, faculty = Faculty.MET, currentSemester } = student.studentProfile;
  const [passed, offerings] = await Promise.all([
    CourseEnrollment.find({ student: student._id, status: EnrollmentStatus.PASSED }).select("course").lean(),
    CourseOffering.find({ term: term._id, publicationStatus: "PUBLISHED" })
      .populate({ path: "course", populate: { path: "prerequisites", select: "code" } })
      .lean(),
  ]);
  const passedIds = new Set(passed.map((e) => String(e.course)));

  return offerings
    .filter(({ course }) => {
      if (!course || course.isAvailable === false) return false;
      return (
        (course.faculty ?? Faculty.MET) === faculty &&
        course.majors.includes(major) &&
        course.recommendedSemester <= currentSemester &&
        course.offeringSeasons.includes(term.season) &&
        !passedIds.has(String(course._id)) &&
        (course.prerequisites ?? []).every((p) => passedIds.has(String(p._id)))
      );
    })
    .map((offering) => ({ offering, course: offering.course }));
};

/** Ids of the courses a draft may contain besides the mandatory ones. */
const eligibleCourseIds = async (student, term) =>
  new Set((await findEligibleOfferings(student, term)).map(({ course }) => String(course._id)));

/**
 * The eligible non-mandatory courses for an advising student this term.
 *
 * @param {string} studentId
 * @returns {Promise<{ courses: Object[] }>} Sorted by recommended semester, then code.
 */
const getEligibleCourses = async (studentId) => {
  const student = await findAdvisingStudent(studentId);
  const term = await getCurrentTerm();
  const [eligible, { mandatoryCourses }, schedule] = await Promise.all([
    findEligibleOfferings(student, term),
    getMandatoryCourses(student._id),
    Schedule.findOne({ student: student._id, term: term._id }).select("entries.course").lean(),
  ]);
  const mandatoryIds = new Set(mandatoryCourses.map((c) => c.courseId));
  const inDraft = new Set((schedule?.entries ?? []).map((e) => String(e.course)));

  const courses = eligible
    .filter(({ course }) => !mandatoryIds.has(String(course._id)))
    .map(({ offering, course }) => ({
      courseId: String(course._id),
      offeringId: String(offering._id),
      courseCode: course.code,
      name: course.name,
      creditHours: creditHoursOf(course),
      recommendedSemester: course.recommendedSemester,
      prerequisites: (course.prerequisites ?? []).map((p) => p.code),
      inDraft: inDraft.has(String(course._id)),
    }))
    .sort((a, b) => a.recommendedSemester - b.recommendedSemester || a.courseCode.localeCompare(b.courseCode));
  return { courses };
};

module.exports = { getEligibleCourses, eligibleCourseIds, findEligibleOfferings };
