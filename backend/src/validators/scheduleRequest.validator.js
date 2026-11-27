const { z } = require("zod");
const { objectId } = require("./common");
const { Season, SlotType } = require("../models/enums");
module.exports = {
  duplicate: z.strictObject({
    sourceAcademicYear: z.string().regex(/^\d{4}-\d{4}$/),
    sourceSeason: z.enum(Object.values(Season)),
    targetTermId: objectId("Target term"),
  }),
  swap: z.strictObject({
    desiredTutorialAssignments: z.array(z.strictObject({
      groupNumber: z.number().int().min(1),
      tutorialNumber: z.number().int().min(1),
    })).min(1).max(100),
  }),
  swapComplete: z.strictObject({ comparisonVersion: z.string().regex(/^[a-f0-9]{64}$/) }),
  change: z.strictObject({
    courseId: objectId("Course"),
    componentType: z.enum(Object.values(SlotType)),
    currentSlotId: objectId("Current slot"),
    requestedSlotId: objectId("Requested slot").optional(),
    preferenceNote: z.string().trim().max(2000).optional(),
  }),
  decision: z
    .strictObject({
      status: z.enum(["APPROVED", "REJECTED"]),
      response: z.string().trim().max(2000).optional(),
      replacementSlotId: objectId("Replacement slot").optional(),
    })
    .refine((b) => b.status !== "APPROVED" || !!b.replacementSlotId, {
      message: "An approved replacement slot is required.",
    }),
  id: z.object({ requestId: objectId("Request") }),
};
