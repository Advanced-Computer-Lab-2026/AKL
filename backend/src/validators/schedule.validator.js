/**
 * @file schedule.validator.js
 * @description Request body schemas for schedule templates and standard-schedule assignment.
 */

const { z } = require("zod");
const { Major, PublicationStatus } = require("../models/enums");

const objectId = (label) =>
  z.string({ error: `${label} is required` }).regex(/^[a-f\d]{24}$/i, { error: `${label} is not a valid ID` });

const entrySchema = z.object({
  offering: objectId("Offering"),
  lectureSlot: objectId("Lecture slot").nullish(),
  tutorialSlot: objectId("Tutorial slot").nullish(),
  labSlot: objectId("Lab slot").nullish(),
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
const entries = z
  .array(entrySchema, { error: "Entries must be a list of courses" })
  .min(1, { error: "A template needs at least one course" });
const publicationStatus = z.enum(Object.values(PublicationStatus), {
  error: "Publication status must be PUBLISHED or UNPUBLISHED",
});

const templateFields = z.object({ major, semester, groupNumber, entries, publicationStatus });

/** POST /api/schedule-templates body. New templates start unpublished. */
const createTemplateSchema = templateFields.extend({
  publicationStatus: publicationStatus.default("UNPUBLISHED"),
});

/** PATCH /api/schedule-templates/:templateId body (any subset, at least one field). */
const updateTemplateSchema = templateFields
  .partial()
  .refine((body) => Object.keys(body).length > 0, { error: "Provide at least one field to update" });

/** PUT /api/students/:studentId/standard-schedule body. */
const assignGroupSchema = z.object({ groupNumber });

module.exports = { createTemplateSchema, updateTemplateSchema, assignGroupSchema };
