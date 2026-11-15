/**
 * @file advisingReminder.controller.js
 * @description HTTP controller for running advising deadline reminder notifications (Req 121).
 */

const asyncHandler = require("../utils/asyncHandler");
const {
  sendOpenScheduleDeadlineReminders,
} = require("../services/advisingReminder.service");

const runDeadlineReminders = asyncHandler(async (req, res) => {
  const result = await sendOpenScheduleDeadlineReminders({
    termId: req.body?.termId,
    forceWindow: Boolean(req.body?.forceWindow),
  });
  return res.status(200).json({
    success: true,
    data: result,
  });
});

module.exports = {
  runDeadlineReminders,
};
