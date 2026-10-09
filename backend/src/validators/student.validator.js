const { z } = require("zod");

const accountStatusSchema = z.object({
  isActive: z.boolean(),
});

const assignAdvisorSchema = z.object({
  advisorEmail: z.string().trim().toLowerCase().email("Invalid email format"),
});

module.exports = { accountStatusSchema, assignAdvisorSchema };
