/**
 * @file schedule.validator.js
 * @description Request body schemas for group schedules, schedule templates and template assignment.
 */

const { z } = require("zod");
const { Major, PublicationStatus } = require("../models/enums");
const { paginationQuery } = require("./common");

const objectId = (label) =>
  z.string({ error: `${label} is required` }).regex(/^[a-f\d]{24}$/i, { error: `${label} is not a valid ID` });

// Strict: a group entry cannot carry tutorial/lab slots and a template entry cannot override the lecture.
const groupEntrySchema = z.strictObject({
  offering: objectId("Offering"),
  lectureSlot: objectId("Lecture slot").nullish(),
  lectureSlot2: objectId("Lecture slot").nullish(),
});
const templateEntrySchema = z.strictObject({
  offering: objectId("Offering"),
  tutorialSlot: objectId("Tutorial slot").nullish(),
  tutorialSlot2: objectId("Tutorial slot").nullish(),
  labSlot: objectId("Lab slot").nullish(),
  labSlot2: objectId("Lab slot").nullish(),
});

const draftEntrySchema = z.strictObject({
  offering: objectId("Offering"),
  lectureSlot: objectId("Lecture slot").nullish(),
  tutorialSlot: objectId("Tutorial slot").nullish(),
  labSlot: objectId("Lab slot").nullish(),
  lectureSlot2: objectId("Lecture slot").nullish(),
  tutorialSlot2: objectId("Tutorial slot").nullish(),
  labSlot2: objectId("Lab slot").nullish(),
});

const major = z.enum(Object.values(Major), { error: `Major must be one of ${Object.values(Major).join(", ")}` });
const semester = z
  .number({ error: "Semester is required" })
  .int({ error: "Semester must be a whole number" })
  .min(1, { error: "Semester must be between 1 and 10" })
  .max(10, { error: "Semester must be between 1 and 10" });
const groupNumber = z
  .number({ error: "Group number is required" })
  .int({ error: "Group number must be a whole number" })
  .min(1, { error: "Group number must be at least 1" });
const templateIdentifier = z
  .string({ error: "Tutorial number is required" })
  .trim()
  .regex(/^[1-9]\d{0,2}$/, { error: "Tutorial number must be a whole number, e.g. 1" });
const publicationStatus = z.enum(Object.values(PublicationStatus), {
  error: "Publication status must be PUBLISHED or UNPUBLISHED",
});

const atLeastOne = { error: "Provide at least one field to update" };
const hasFields = (body) => Object.keys(body).length > 0;

const groupFields = z.object({
  major,
  semester,
  groupNumber,
  entries: z
    .array(groupEntrySchema, { error: "Entries must be a list of courses" })
    .min(1, { error: "A group schedule needs at least one course" }),
});

/** POST /api/group-schedules body. */
const createGroupSchema = groupFields;

/** PATCH /api/group-schedules/:groupId body (any subset, at least one field). */
const updateGroupSchema = groupFields.partial().refine(hasFields, atLeastOne);

const templateFields = z.object({
  templateIdentifier,
  // Courses without a tutorial or lab can be left out, so an empty list is valid.
  entries: z.array(templateEntrySchema, { error: "Entries must be a list of courses" }),
  publicationStatus,
});

/** POST /api/schedule-templates body. New templates start unpublished. */
const createTemplateSchema = templateFields.extend({
  groupSchedule: objectId("Group schedule"),
  entries: templateFields.shape.entries.default([]),
  publicationStatus: publicationStatus.default("UNPUBLISHED"),
});

/** PATCH /api/schedule-templates/:templateId body (any subset, at least one field). Sending a different `groupSchedule` moves the template. */
const updateTemplateSchema = templateFields
  .partial()
  .extend({ groupSchedule: objectId("Group schedule").optional() })
  .refine(hasFields, atLeastOne);

/** GET /api/group-schedules and /api/schedule-templates query (all optional filters). */
const listQuerySchema = z.object({
  major: major.optional(),
  semester: z.coerce.number().int().min(1).max(10).optional(),
  groupSchedule: objectId("Group schedule").optional(),
  // Server-side order and paging; without `page` the whole list comes back.
  sortBy: z.enum(["major", "semester", "groupNumber", "templateIdentifier", "courses", "status"]).optional(),
  sortOrder: z.enum(["asc", "desc"]).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

const toArray = (val) => {
  if (val === undefined || val === null || val === "") return undefined;
  if (Array.isArray(val)) return val;
  if (typeof val === "string") return val.split(",").map((s) => s.trim()).filter(Boolean);
  return val;
};

const scheduleHistoryQuerySchema = z.object({
  ...paginationQuery,
  studentId: objectId("Student ID").optional(),
  q: z.string().trim().max(100).optional(),
  action: z.preprocess(
    toArray,
    z.array(z.enum(["PROCESSED", "REOPENED"])).min(1).optional(),
  ),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
}).refine(
  ({ from, to }) => !from || !to || from <= to,
  { message: "From date must be on or before the to date.", path: ["to"] },
);

/** PUT /api/students/:studentId/standard-schedule body. */
const assignTemplateSchema = z.object({ templateId: objectId("Template") });

/**
 * PUT /api/students/:studentId/draft-schedule body. An empty list clears the draft.
 * Extra credit hours come from settled extra-hours requests, not from this body.
 */
const saveDraftSchema = z.object({
  entries: z.array(draftEntrySchema, { error: "Entries must be a list of courses" }),
});

/**
 * `cohortSize` is the number of normal students to plan for.
 */
const cohortFields = {
  major,
  semester,
  cohortSize: z
    .number({ error: "Cohort size must be a number" })
    .int({ error: "Cohort size must be a whole number" })
    .min(1, { error: "Cohort size must be at least 1" })
    .max(100000, { error: "Cohort size is too large" })
    .default(480),
};

/** POST /api/schedule-generator/groups[/preview] body: the cohort plus the optional number of groups. */
const generateGroupsSchema = z.object({
  ...cohortFields,
  groupCount: z
    .number({ error: "Number of groups must be a number" })
    .int({ error: "Number of groups must be a whole number" })
    .min(1, { error: "Number of groups must be at least 1" })
    .max(100000, { error: "Number of groups is too large" })
    .optional(),
});

/** POST /api/schedule-generator/templates[/preview] body: the cohort plus the optional tutorials per group. */
const generateTemplatesSchema = z.object({
  ...cohortFields,
  templatesPerGroup: z
    .number({ error: "Number of tutorials per group must be a number" })
    .int({ error: "Number of tutorials per group must be a whole number" })
    .min(1, { error: "Number of tutorials per group must be at least 1" })
    .max(999, { error: "Number of tutorials per group can be at most 999" })
    .optional(),
});

/** POST /api/schedule-generator/demo body: the cohort plus the optional groups and tutorials per group. */
const generateDemoSchema = generateGroupsSchema.extend({
  templatesPerGroup: generateTemplatesSchema.shape.templatesPerGroup,
});

/** POST /api/students/:studentId/auto-draft body. */
const autoDraftSchema = z.object({
  reserveHours: z
    .number({ error: "Reserve hours must be a number" })
    .int({ error: "Reserve hours must be a whole number" })
    .min(0, { error: "Reserve hours can't be negative" })
    .max(34, { error: "Reserve hours can be at most 34" })
    .optional(),
  dryRun: z.boolean({ error: "dryRun must be true or false" }).optional(),
});

module.exports = {
  generateGroupsSchema,
  generateTemplatesSchema,
  generateDemoSchema,
  autoDraftSchema,
  saveDraftSchema,
  createGroupSchema,
  updateGroupSchema,
  createTemplateSchema,
  updateTemplateSchema,
  assignTemplateSchema,
  listQuerySchema,
  scheduleHistoryQuerySchema,
};
