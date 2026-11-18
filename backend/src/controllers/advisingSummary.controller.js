const asyncHandler = require("../utils/asyncHandler");
const advisingSummaryService = require("../services/advisingSummary.service");

/** GET /api/students/:studentId/advising-summary (Req 59) */
const getAdvisingSummary = asyncHandler(async (req, res) => {
  const data = await advisingSummaryService.getAdvisingSummary(req.user, req.params.studentId);
  res.json({ success: true, data });
});

module.exports = { getAdvisingSummary };
