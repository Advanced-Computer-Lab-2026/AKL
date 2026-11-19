/**
 * @file course.service.js
 * @description Administrator CRUD for the course catalogue (SchemaPlan.md 3.2, Req 19-22).
 * Owns the rules that need the database: a course is unique by code, semester
 * and shared major (utils/courseKey.js, the same rule the CSV import uses),
 * prerequisites must exist, be available, share a major and form no cycle, and
 * a course other courses depend on can't be deleted. Deleting is a soft delete
 * (`isAvailable: false`) because schedules and transcripts reference courses.
 */

const { mongoose } = require("../models/modelUtils");
const { Course } = require("../models");
const AppError = require("../utils/AppError");
const { describeCourse, findExistingMatches, sharesMajor } = require("../utils/courseKey");
const { Availability } = require("../validators/course.validator");

const SUMMARY_FIELDS = "code name";
const IDENTITY_FIELDS = "code majors recommendedSemester isAvailable";

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const fieldError = (field, message, status = 400) =>
  new AppError(message, status, "VALIDATION_ERROR", { fieldErrors: { [field]: [message] } });

const getTotalHours = (course) =>
  (course.lectureHours ?? 0) + (course.tutorialHours ?? 0) + (course.labHours ?? 0);

/**
 * The API shape of a course. Prerequisites are resolved to `{ id, code, name }`
 * so the client never has to look them up; ids that no longer resolve are dropped.
 *
 * @param {Object} course - A course document or lean object.
 * @param {Map<string, { _id: unknown, code: string, name: string }>} prerequisiteById
 */
const toCourseDto = (course, prerequisiteById) => ({
  id: String(course._id),
  code: course.code,
  name: course.name,
  lectureHours: course.lectureHours ?? 0,
  tutorialHours: course.tutorialHours ?? 0,
  labHours: course.labHours ?? 0,
  totalHours: getTotalHours(course),
  courseType: course.courseType,
  faculty: course.faculty,
  majors: course.majors,
  recommendedSemester: course.recommendedSemester,
  offeringSeasons: course.offeringSeasons,
  prerequisites: (course.prerequisites ?? [])
    .map((id) => prerequisiteById.get(String(id)))
    .filter(Boolean)
    .map(({ _id, code, name }) => ({ id: String(_id), code, name })),
  isAvailable: course.isAvailable,
  createdAt: course.createdAt,
  updatedAt: course.updatedAt,
});

/** Turns courses into DTOs with one query for all of their prerequisites. */
const toCourseDtos = async (courses) => {
  const ids = [...new Set(courses.flatMap((course) => (course.prerequisites ?? []).map(String)))];
  const found = ids.length ? await Course.find({ _id: { $in: ids } }).select(SUMMARY_FIELDS).lean() : [];
  const byId = new Map(found.map((course) => [String(course._id), course]));
  return courses.map((course) => toCourseDto(course, byId));
};

const findCourse = async (courseId) => {
  if (!mongoose.isValidObjectId(courseId)) {
    throw new AppError("Invalid course ID.", 400, "INVALID_COURSE_ID");
  }
  const course = await Course.findById(courseId);
  if (!course) {
    throw new AppError("Course not found.", 404, "COURSE_NOT_FOUND");
  }
  return course;
};

/**
 * @throws {AppError} 409 COURSE_ALREADY_EXISTS, or COURSE_DELETED_EXISTS when
 * the clashing course was deleted (it still holds the unique key, so the admin
 * should restore it instead).
 */
const assertUnique = async (candidate, excludeId) => {
  const sameCode = await Course.find({ code: candidate.code }).select(IDENTITY_FIELDS).lean();
  const clash = findExistingMatches(
    candidate,
    sameCode.filter((course) => String(course._id) !== String(excludeId)),
  )[0];
  if (!clash) return;

  if (clash.isAvailable === false) {
    throw new AppError(
      `${describeCourse(clash)} was deleted. Restore it instead of creating it again.`,
      409,
      "COURSE_DELETED_EXISTS",
      { courseId: String(clash._id) },
    );
  }
  throw new AppError(
    `${describeCourse(clash)} already exists.`,
    409,
    "COURSE_ALREADY_EXISTS",
    { courseId: String(clash._id) },
  );
};

/** True when following prerequisites from `startIds` reaches `targetId`. */
const reaches = async (startIds, targetId) => {
  const seen = new Set();
  let frontier = startIds.map(String);

  while (frontier.length) {
    if (frontier.includes(String(targetId))) return true;
    frontier.forEach((id) => seen.add(id));
    const courses = await Course.find({ _id: { $in: frontier } }).select("prerequisites").lean();
    frontier = [...new Set(courses.flatMap((course) => course.prerequisites.map(String)))].filter(
      (id) => !seen.has(id),
    );
  }
  return false;
};

/**
 * Checks a course's prerequisites: each must exist, be available and share a
 * major with the course, and the list can't include the course or form a cycle.
 *
 * @param {{ _id?: unknown, majors: string[], prerequisites: string[] }} course - The course as it will be saved.
 * @throws {AppError} 400 VALIDATION_ERROR on `prerequisites`.
 */
const assertPrerequisitesValid = async ({ _id, majors, prerequisites }) => {
  if (prerequisites.length === 0) return;
  if (_id && prerequisites.map(String).includes(String(_id))) {
    throw fieldError("prerequisites", "A course can't be its own prerequisite.");
  }

  const found = await Course.find({ _id: { $in: prerequisites } })
    .select(`${IDENTITY_FIELDS} prerequisites`)
    .lean();
  if (found.length !== prerequisites.length) {
    throw fieldError("prerequisites", "One or more prerequisites don't exist.");
  }
  const unavailable = found.find((course) => !course.isAvailable);
  if (unavailable) {
    throw fieldError("prerequisites", `${describeCourse(unavailable)} was deleted and can't be a prerequisite.`);
  }
  const unrelated = found.find((course) => !sharesMajor(course.majors, majors));
  if (unrelated) {
    throw fieldError("prerequisites", `${describeCourse(unrelated)} doesn't share a major with this course.`);
  }
  if (_id && (await reaches(prerequisites, _id))) {
    throw fieldError("prerequisites", "These prerequisites would make the course depend on itself.");
  }
};

/** @throws {AppError} 409 COURSE_IN_USE when an available course lists this one as a prerequisite. */
const assertNotInUse = async (course) => {
  const dependent = await Course.findOne({ prerequisites: course._id, isAvailable: true })
    .select(IDENTITY_FIELDS)
    .lean();
  if (dependent) {
    throw new AppError(
      `${course.code} is a prerequisite of ${describeCourse(dependent)}. Remove it there first.`,
      409,
      "COURSE_IN_USE",
      { courseId: String(dependent._id) },
    );
  }
};

/** The Mongo filter for a validated list query. */
const buildListFilter = ({ search, major, semester, courseType, season, availability }) => {
  const filter = {};
  if (search) {
    const pattern = new RegExp(escapeRegExp(search), "i");
    filter.$or = [{ code: pattern }, { name: pattern }];
  }
  if (major && major.length) {
    filter.majors = { $in: Array.isArray(major) ? major : [major] };
  }
  if (semester && semester.length) {
    filter.recommendedSemester = { $in: Array.isArray(semester) ? semester : [semester] };
  }
  if (courseType && courseType.length) {
    filter.courseType = { $in: Array.isArray(courseType) ? courseType : [courseType] };
  }
  if (season && season.length) {
    filter.offeringSeasons = { $in: Array.isArray(season) ? season : [season] };
  }
  if (availability !== Availability.ALL) {
    filter.isAvailable = availability === Availability.AVAILABLE;
  }
  return filter;
};

/**
 * @param {{ _id: unknown }} actor - The administrator (createdBy).
 * @param {Object} body - A validated createCourseSchema body.
 * @returns {Promise<Object>} The new course.
 * @throws {AppError} 400 bad prerequisites, 409 duplicate course.
 */
const createCourse = async (actor, body) => {
  const fields = { prerequisites: [], ...body };
  await assertUnique(fields);
  await assertPrerequisitesValid(fields);

  try {
    const course = await Course.create({ ...fields, createdBy: actor._id });
    return (await toCourseDtos([course]))[0];
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError("That course already exists.", 409, "COURSE_ALREADY_EXISTS");
    }
    throw error;
  }
};

/**
 * Updates any subset of a course's fields. The uniqueness and prerequisite
 * rules are checked against the course as it would be after the change.
 * `isAvailable: true` restores a deleted course; `false` deletes it (same
 * rules as DELETE).
 *
 * @param {{ _id: unknown }} actor - The administrator (updatedBy).
 * @param {string} courseId
 * @param {Object} body - A validated updateCourseSchema body.
 * @returns {Promise<Object>} The updated course.
 * @throws {AppError} 400 invalid id or prerequisites, 404 unknown course, 409 duplicate or in use.
 */
const updateCourse = async (actor, courseId, body) => {
  const course = await findCourse(courseId);
  const changes = {
    code: course.code,
    majors: course.majors,
    recommendedSemester: course.recommendedSemester,
    prerequisites: course.prerequisites.map(String),
    ...body,
  };
  const candidate = { ...changes, _id: course._id };
  const touches = (...fields) => fields.some((field) => field in body);

  if (touches("code", "majors", "recommendedSemester")) {
    await assertUnique(candidate, course._id);
  }
  if (touches("majors", "prerequisites") || body.isAvailable === true) {
    await assertPrerequisitesValid(candidate);
  }
  if (body.isAvailable === false && course.isAvailable) {
    await assertNotInUse(course);
  }

  course.set({ ...changes, updatedBy: actor._id });
  try {
    await course.save();
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError("That course already exists.", 409, "COURSE_ALREADY_EXISTS");
    }
    throw error;
  }
  return (await toCourseDtos([course]))[0];
};

/**
 * Soft-deletes a course. Deleting a deleted course is a no-op.
 * @throws {AppError} 400 invalid id, 404 unknown course, 409 COURSE_IN_USE.
 */
const deleteCourse = async (actor, courseId) => {
  const course = await findCourse(courseId);
  if (course.isAvailable) {
    await assertNotInUse(course);
    course.set({ isAvailable: false, updatedBy: actor._id });
    await course.save();
  }
  return (await toCourseDtos([course]))[0];
};

/**
 * @param {Object} query - A validated listCoursesQuerySchema query.
 * @returns {Promise<{ data: Object[], meta: { page: number, limit: number, total: number } }>}
 */
const listCourses = async (query) => {
  const { page, limit } = query;
  const filter = buildListFilter(query);

  const [courses, total] = await Promise.all([
    Course.find(filter)
      .sort({ code: 1, recommendedSemester: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Course.countDocuments(filter),
  ]);
  return { data: await toCourseDtos(courses), meta: { page, limit, total } };
};

const getCourse = async (courseId) => (await toCourseDtos([await findCourse(courseId)]))[0];

module.exports = { createCourse, updateCourse, deleteCourse, listCourses, getCourse };
