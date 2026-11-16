/**
 * @file coordinatorDashboard.validator.js
 * @description Zod validation schema for Coordinator Pending-Work Dashboard query parameters (Req 122).
 */

const { z } = require("zod");

const coordinatorDashboardQuerySchema = z.object({
  studentType: z.enum(["NORMAL", "ADVISING"]).optional(),
  workflowStatus: z.string().trim().optional(),
  blockingBy: z
    .enum(["STUDENT", "ADVISOR", "COORDINATOR", "FINANCE", "SYSTEM", "NONE"])
    .optional(),
  requestType: z
    .enum([
      "MANDATORY_REMOVAL",
      "EXTRA_HOURS",
      "SLOT_CHANGE",
      "GROUP_SWAP",
      "GRADUATION_PLAN",
      "EXIT_EXAM",
      "FINANCIAL_REVERSAL",
    ])
    .optional(),
  advisorId: z.string().trim().optional(),
  onlyPendingWork: z
    .enum(["true", "false"])
    .optional()
    .transform((val) => val === "true"),
  q: z.string().trim().optional(),
  sortBy: z
    .enum(["statusUpdatedAt", "fullName", "studentId"])
    .optional()
    .default("statusUpdatedAt"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

module.exports = {
  coordinatorDashboardQuerySchema,
};
