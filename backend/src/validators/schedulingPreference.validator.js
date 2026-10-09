/**
 * @file schedulingPreference.validator.js
 * @description Request body schema for submitting or updating scheduling
 * preferences (Req 57). Each PreferenceItem's shape depends on its `kind`
 * (SchemaPlan.md's TYPE PreferenceItem comments), so items are validated as a
 * discriminated union: exactly the fields that kind uses, nothing else.
 */

const { z } = require("zod");
const { Day, PreferenceKind, SlotType } = require("../models/enums");

/** A 24-character hex MongoDB ObjectId. */
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
/** Matches SlotGroup's own startTime/endTime pattern (models/SlotGroup.model.js). */
const TIME_PATTERN = /^\d{2}:\d{2}$/;
/** Preferred / avoided time ranges must fall within the teaching day, 8:00 AM to 6:00 PM. */
const EARLIEST_TIME = "08:00";
const LATEST_TIME = "18:00";

/** An "HH:mm" time within the teaching day. Zero-padded HH:mm strings compare in time order. */
const dayTime = (field) =>
  z
    .string({ error: `${field} is required` })
    .regex(TIME_PATTERN, { error: `${field} must be HH:mm` })
    .refine((time) => time >= EARLIEST_TIME && time <= LATEST_TIME, {
      error: `${field} must be between ${EARLIEST_TIME} and ${LATEST_TIME}`,
    });

const MAX_ITEMS = 40;
const MAX_NOTE_LENGTH = 1000;

const priority = z
  .number({ error: "priority is required" })
  .int()
  .min(1, { error: "priority must be at least 1" });

/** PREFERRED_DAY, AVOIDED_DAY, DESIRED_DAY_OFF: just a day. */
const dayItem = (kind) =>
  z
    .object({
      kind: z.literal(kind),
      priority,
      day: z.enum(Object.values(Day), { error: "Enter a valid day" }),
    })
    .strict();

/** PREFERRED_TIME_RANGE, AVOIDED_TIME_RANGE: a time range, on any day or one day. */
const timeRangeItem = (kind) =>
  z
    .object({
      kind: z.literal(kind),
      priority,
      day: z.enum(Object.values(Day)).optional(),
      startTime: dayTime("startTime"),
      endTime: dayTime("endTime"),
    })
    .strict()
    .refine((item) => item.startTime < item.endTime, {
      error: "startTime must be before endTime",
      path: ["endTime"],
    });

/** PREFERRED_GROUP: a specific slot of a specific course. */
const groupItem = z
  .object({
    kind: z.literal(PreferenceKind.PREFERRED_GROUP),
    priority,
    course: z
      .string({ error: "course is required" })
      .regex(OBJECT_ID_PATTERN, { error: "Invalid course id" }),
    slotType: z.enum(Object.values(SlotType), { error: "Enter a valid slotType" }),
    groupNumber: z
      .number({ error: "groupNumber is required" })
      .int()
      .min(1, { error: "groupNumber must be at least 1" }),
  })
  .strict();

const preferenceItemSchema = z.discriminatedUnion("kind", [
  dayItem(PreferenceKind.PREFERRED_DAY),
  dayItem(PreferenceKind.AVOIDED_DAY),
  dayItem(PreferenceKind.DESIRED_DAY_OFF),
  timeRangeItem(PreferenceKind.PREFERRED_TIME_RANGE),
  timeRangeItem(PreferenceKind.AVOIDED_TIME_RANGE),
  groupItem,
]);

/**
 * POST /api/students/me/scheduling-preferences body.
 * `items` replaces the whole set (submit or update, Req 57); `priority` is
 * required to be unique within the submitted set (1 = highest).
 */
const schedulingPreferencesSchema = z
  .object({
    items: z
      .array(preferenceItemSchema, { error: "items must be an array" })
      .max(MAX_ITEMS, { error: `At most ${MAX_ITEMS} preferences.` })
      .default([]),
    note: z
      .string()
      .trim()
      .max(MAX_NOTE_LENGTH, { error: `note must be at most ${MAX_NOTE_LENGTH} characters.` })
      .optional(),
  })
  .superRefine((data, ctx) => {
    const seenPriorities = new Set();
    data.items.forEach((item, index) => {
      if (seenPriorities.has(item.priority)) {
        ctx.addIssue({
          code: "custom",
          message: `priority ${item.priority} is used more than once.`,
          path: ["items", index, "priority"],
        });
      }
      seenPriorities.add(item.priority);
    });
  });

module.exports = { schedulingPreferencesSchema };
