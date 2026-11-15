/**
 * @file probationWarning.controller.js
 * @description HTTP controller for evaluating consecutive probation semesters and dispatching warning emails (Req 118).
 */

const asyncHandler = require("../utils/asyncHandler");
const {
  evaluateAndSendProbationWarnings,
} = require("../services/probationWarning.service");

const runProbationWarnings = asyncHandler(async (req, res) => {
  const result = await evaluateAndSendProbationWarnings({
    termId: req.body?.termId,
    actorId: req.user?._id || req.user?.id,
  });
  return res.status(200).json({
    success: true,
    data: result,
  });
});

module.exports = {
  runProbationWarnings,
};
