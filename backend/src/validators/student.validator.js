const { z } = require("zod");

const accountStatusSchema = z.object({
  isActive: z.boolean(),
});

module.exports = { accountStatusSchema };
