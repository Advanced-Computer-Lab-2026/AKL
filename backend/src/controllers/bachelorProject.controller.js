const asyncHandler = require("../utils/asyncHandler");
const service = require("../services/bachelorProject.service");

/** GET /api/students/:studentId/bachelor-project */
const getBachelorProject = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.getBachelorProject(req.user, req.params.studentId) });
});

/** PUT /api/students/:studentId/bachelor-project */
const setBachelorProject = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: await service.setBachelorProject(req.user, req.params.studentId, req.body.season),
  });
});

/** DELETE /api/students/:studentId/bachelor-project */
const removeBachelorProject = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.removeBachelorProject(req.user, req.params.studentId) });
});

module.exports = { getBachelorProject, removeBachelorProject, setBachelorProject };
