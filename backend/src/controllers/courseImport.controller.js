/**
 * @file courseImport.controller.js
 * @description HTTP handler for importing courses from a CSV file (Req 47).
 * Administrators only (enforced on the route).
 */

const asyncHandler = require("../utils/asyncHandler");
const { importCoursesFromCsv } = require("../services/courseImport.service");

/**
 * POST /api/courses/import[?dryRun=true]
 * Body: the CSV file itself, Content-Type: text/csv.
 * dryRun=true validates and returns what would be created/updated without writing.
 */
const importCourses = asyncHandler(async (req, res) => {
  const data = await importCoursesFromCsv(req.body, {
    actorId: req.user._id,
    dryRun: req.query.dryRun === "true",
  });
  res.json({ success: true, data });
});

module.exports = { importCourses };
