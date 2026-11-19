const { z } = require("zod");
const { SlotChangeStatus } = require("../models/enums");

const objectId = (label) =>
  z.string().regex(/^[a-f\d]{24}$/i, `${label} must be a valid id`);

/** "" means "no filter", so a cleared form field never turns into a 400. */
const optional = (schema) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

/** A day (2026-11-18) or a moment (2026-11-18T09:00:00.000Z): the bounds of the submission-date filter. */
const dateBound = z.union([z.iso.date(), z.iso.datetime()]);

const toArray = (val) => {
  if (val === undefined || val === null || val === "") return undefined;
  if (Array.isArray(val)) return val;
  if (typeof val === "string") return val.split(",").map((s) => s.trim()).filter(Boolean);
  return val;
};

/** GET /api/slot-change-requests query. */
const listQuerySchema = z.object({
  q: optional(z.string().trim().max(100, "Search must be at most 100 characters")),
  status: z.preprocess(
    toArray,
    z.array(z.enum(Object.values(SlotChangeStatus))).min(1).optional(),
  ),
  advisor: z.preprocess(
    toArray,
    z.array(objectId("Advisor")).min(1).optional(),
  ),
  course: z.preprocess(
    toArray,
    z.array(objectId("Course")).min(1).optional(),
  ),
  from: optional(dateBound),
  to: optional(dateBound),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

/** POST /api/slot-change-requests/:requestId/decision body. */
const decisionSchema = z
  .strictObject({
    decision: z.enum([SlotChangeStatus.APPROVED, SlotChangeStatus.REJECTED], {
      error: "Decision must be APPROVED or REJECTED",
    }),
    /** The slot the student moves into: required to approve, not allowed on a rejection. */
    replacementSlotId: objectId("Replacement slot").optional(),
    note: z.string().trim().max(1000, "Response note cannot exceed 1000 characters").optional(),
  })
  .superRefine((body, ctx) => {
    if (body.decision === SlotChangeStatus.APPROVED && !body.replacementSlotId) {
      ctx.addIssue({
        code: "custom",
        path: ["replacementSlotId"],
        message: "Choose the slot the student moves into.",
      });
    }
    if (body.decision === SlotChangeStatus.REJECTED && body.replacementSlotId) {
      ctx.addIssue({
        code: "custom",
        path: ["replacementSlotId"],
        message: "A rejected request has no replacement slot.",
      });
    }
  });

module.exports = { listQuerySchema, decisionSchema };
