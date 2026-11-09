const { z } = require("zod");
const { MandatoryRemovalReason } = require("../models/enums");

/** POST /api/students/:studentId/mandatory-courses/:courseId/removal-requests body. */
const createRemovalRequestSchema = z.object({
  reason: z.enum(Object.values(MandatoryRemovalReason), { error: "Choose a valid removal reason" }),
  note: z.string().trim().max(1000, "Note cannot exceed 1000 characters").optional(),
});

/** PATCH /api/students/:studentId/mandatory-courses/removal-requests/:requestId body. */
const decideRemovalRequestSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"], { error: "Decision must be APPROVED or REJECTED" }),
  responseNote: z.string().trim().max(1000, "Response note cannot exceed 1000 characters").optional(),
});

module.exports = { createRemovalRequestSchema, decideRemovalRequestSchema };
