/**
 * @file advisor.validator.js
 * @description Zod schemas for advisor management.
 */

const z = require("zod");

const addAdvisorSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email format"),
});

const removeAdvisorSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email format"),
});

module.exports = {
  addAdvisorSchema,
  removeAdvisorSchema,
};
