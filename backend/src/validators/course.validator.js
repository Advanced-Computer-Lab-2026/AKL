/**
 * @file course.validator.js
 * @description Request schemas for the course catalogue (Req 19-22). These check
 * the shape of each field. Rules that need the database (duplicate course,
 * prerequisites that exist / share a major / form no cycle) live in
 * course.service.js.
 */

const { z } = require("zod");
const { CourseType, Faculty, Major, Season } = require("../models/enums");
const { normalizeCode } = require("../utils/courseKey");
const { objectId, paginationQuery } = require("./common");

const MAX_SEMESTER = 10;

const oneOf = (enumObject, label) =>
  z.enum(Object.values(enumObject), {
    error: `${label} must be one of ${Object.values(enumObject).join(", ")}`,
  });

/** A non-empty list of enum values, duplicates removed. */
const enumList = (enumObject, label) =>
  z
    .array(oneOf(enumObject, label), { error: `${label} is required` })
    .min(1, { error: `Select at least one ${label.toLowerCase()}` })
    .transform((values) => [...new Set(values)]);

/** A semester number; query-string values arrive as text, so the query coerces. */
const semester = (label, { coerce = false } = {}) =>
  (coerce ? z.coerce : z)
    .number({ error: `${label} must be a number` })
    .int({ error: `${label} must be a whole number` })
    .min(1, { error: `${label} must be between 1 and ${MAX_SEMESTER}` })
    .max(MAX_SEMESTER, { error: `${label} must be between 1 and ${MAX_SEMESTER}` });

const courseFields = {
  code: z
    .string({ error: "Code is required" })
    .trim()
    .min(1, { error: "Code is required" })
    .max(20, { error: "Code can be at most 20 characters" })
    .transform(normalizeCode),
  name: z
    .string({ error: "Name is required" })
    .trim()
    .min(1, { error: "Name is required" })
    .max(120, { error: "Name can be at most 120 characters" }),
  lectureHours: z.number().min(0).default(0),
  tutorialHours: z.number().min(0).default(0),
  labHours: z.number().min(0).default(0),
  courseType: oneOf(CourseType, "Course type"),
  faculty: oneOf(Faculty, "Faculty"),
  majors: enumList(Major, "Major"),
  recommendedSemester: semester("Recommended semester"),
  offeringSeasons: enumList(Season, "Offering season"),
  prerequisites: z
    .array(objectId("Prerequisite"), { error: "Prerequisites must be a list" })
    .transform((ids) => [...new Set(ids)]),
};

/** POST /api/courses body. Faculty and prerequisites are optional. */
const createCourseSchema = z.object({
  ...courseFields,
  faculty: courseFields.faculty.optional(),
  prerequisites: courseFields.prerequisites.optional(),
}).refine(
  (course) => course.lectureHours + course.tutorialHours + course.labHours > 0,
  { error: "At least one lecture, tutorial or lab is required" },
);

/**
 * PATCH /api/courses/:courseId body: any subset of the fields, at least one.
 * `isAvailable: true` restores a deleted course.
 */
const updateCourseSchema = z
  .object({
    ...Object.fromEntries(
      Object.entries(courseFields).map(([field, schema]) => [field, (schema instanceof z.ZodDefault ? schema.removeDefault() : schema).optional()]),
    ),
    isAvailable: z.boolean({ error: "Availability must be true or false" }).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, {
    error: "Provide at least one field to update",
  });

const Availability = Object.freeze({ AVAILABLE: "AVAILABLE", DELETED: "DELETED", ALL: "ALL" });

const toArray = (val) => {
  if (val === undefined || val === null || val === "") return undefined;
  if (Array.isArray(val)) return val;
  if (typeof val === "string") return val.split(",").map((s) => s.trim()).filter(Boolean);
  return val;
};

const toSemesterArray = (val) => {
  const arr = toArray(val);
  if (!arr) return undefined;
  return arr.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= MAX_SEMESTER);
};

/** GET /api/courses query: filters plus pagination. The default hides deleted courses. */
const listCoursesQuerySchema = z.object({
  ...paginationQuery,
  search: z.string().trim().min(1).optional(),
  major: z.preprocess(
    toArray,
    z.array(oneOf(Major, "Major")).min(1).optional(),
  ),
  semester: z.preprocess(
    toSemesterArray,
    z.array(z.number().int().min(1).max(MAX_SEMESTER)).min(1).optional(),
  ),
  courseType: z.preprocess(
    toArray,
    z.array(oneOf(CourseType, "Course type")).min(1).optional(),
  ),
  season: z.preprocess(
    toArray,
    z.array(oneOf(Season, "Season")).min(1).optional(),
  ),
  availability: oneOf(Availability, "Availability").default(Availability.AVAILABLE),
});

module.exports = {
  Availability,
  createCourseSchema,
  updateCourseSchema,
  listCoursesQuerySchema,
};
