const { z } = require("zod");
const { BachelorProjectSeason } = require("../models/enums");

/** PUT /api/students/:studentId/bachelor-project body. */
const setBachelorProjectSchema = z.strictObject({
  season: z.enum(Object.values(BachelorProjectSeason), {
    error: "Choose Winter or Spring",
  }),
});

module.exports = { setBachelorProjectSchema };
