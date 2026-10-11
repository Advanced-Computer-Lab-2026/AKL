/**
 * @file advisor.controller.js
 * @description Controller for advisor management endpoints.
 */

const advisorService = require("../services/advisor.service");
const asyncHandler = require("../utils/asyncHandler");

const addAdvisor = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const coordinatorId = req.user._id;

  const result = await advisorService.addAdvisor(email, coordinatorId);

  return res.json({
    success: true,
    data: result,
  });
});

const removeAdvisor = asyncHandler(async (req, res) => {
  const { email } = req.params;
  const coordinatorId = req.user._id;

  await advisorService.removeAdvisor(email, coordinatorId, {
    force: req.query.force === "true",
  });

  return res.json({
    success: true,
    data: null,
  });
});

module.exports = {
  addAdvisor,
  removeAdvisor,
};
