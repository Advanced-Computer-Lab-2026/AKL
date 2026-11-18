/**
 * @file bachelorEligibility.service.js
 * @description Req 59: whether an advising student may take the bachelor project. Loads the
 * catalogue and the student's enrollments and applies the rule in utils/bachelorProject.js. Used
 * by the advising summary, by adding the project (Req 60) and by schedule validation, which
 * checks again before a schedule with a project is marked ready or processed.
 */

const { Course, CourseEnrollment } = require("../models");
const { CourseType, Faculty } = require("../models/enums");
const {
  ENGLISH_COURSE_CODES,
  LAST_REQUIRED_SEMESTER,
  assessBachelorEligibility,
} = require("../utils/bachelorProject");

/**
 * @param {{ _id: any, studentProfile: { faculty?: string, major: string } }} student - An advising student.
 * @returns {Promise<ReturnType<typeof assessBachelorEligibility>>}
 */
const getBachelorEligibility = async (student) => {
  const profile = student.studentProfile;
  const inCatalogue = {
    faculty: profile.faculty ?? Faculty.MET,
    majors: profile.major,
    isAvailable: true,
  };
  const [required, english] = await Promise.all([
    Course.find({
      ...inCatalogue,
      recommendedSemester: { $lte: LAST_REQUIRED_SEMESTER },
      courseType: { $ne: CourseType.ELECTIVE },
    })
      .select("code name")
      .lean(),
    Course.find({ ...inCatalogue, code: { $in: ENGLISH_COURSE_CODES } })
      .select("code name")
      .lean(),
  ]);

  const enrollments = await CourseEnrollment.find({
    student: student._id,
    course: { $in: [...required, ...english].map((course) => course._id) },
  })
    .select("course status")
    .lean();
  const statusesByCourse = new Map();
  for (const { course, status } of enrollments) {
    statusesByCourse.set(String(course), [...(statusesByCourse.get(String(course)) ?? []), status]);
  }

  // English courses count once even though they also belong to semesters 1-4.
  const seen = new Set(english.map((course) => String(course._id)));
  const requiredCourses = [...required.filter((course) => !seen.has(String(course._id))), ...english];
  return assessBachelorEligibility({ requiredCourses, englishCourses: english, statusesByCourse });
};

module.exports = { getBachelorEligibility };
