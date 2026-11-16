/**
 * @file coordinatorDashboard.controller.js
 * @description HTTP handler for the Coordinator Pending-Work Dashboard (Req 122).
 */

const asyncHandler = require("../utils/asyncHandler");
const coordinatorDashboard = require("../services/coordinatorDashboard.service");

const getDashboard = asyncHandler(async (req, res) => {
  const result = await coordinatorDashboard.getPendingWorkDashboard(req.query);
  res.json({
    success: true,
    data: {
      term: result.term,
      summary: result.summary,
      items: result.items,
      meta: result.meta,
    },
    meta: result.meta,
  });
});

module.exports = {
  getDashboard,
};
