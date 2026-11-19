/**
 * @file coordinatorDashboard.validator.js
 * @description Zod validation schema for Coordinator Pending-Work Dashboard query parameters (Req 122).
 */

const { z } = require("zod");

const toArray = (val) => {
  if (val === undefined || val === null || val === "") return undefined;
  if (Array.isArray(val)) return val;
  if (typeof val === "string") return val.split(",").map((s) => s.trim()).filter(Boolean);
  return val;
};

const coordinatorDashboardQuerySchema = z.object({
  studentType: z.preprocess(
    toArray,
    z.array(z.enum(["NORMAL", "ADVISING"])).min(1).optional(),
  ),
  workflowStatus: z.preprocess(
    toArray,
    z.array(z.string().trim()).min(1).optional(),
  ),
  blockingBy: z.preprocess(
    toArray,
    z
      .array(
        z.enum(["STUDENT", "ADVISOR", "COORDINATOR", "FINANCE", "SYSTEM", "NONE"]),
      )
      .min(1)
      .optional(),
  ),
  requestType: z.preprocess(
    toArray,
    z
      .array(
        z.enum([
          "MANDATORY_REMOVAL",
          "EXTRA_HOURS",
          "SLOT_CHANGE",
          "GROUP_SWAP",
          "GRADUATION_PLAN",
          "EXIT_EXAM",
          "FINANCIAL_REVERSAL",
        ]),
      )
      .min(1)
      .optional(),
  ),
  advisorId: z.preprocess(
    toArray,
    z.array(z.string().trim()).min(1).optional(),
  ),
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
