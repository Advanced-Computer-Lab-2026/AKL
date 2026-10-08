/**
 * @file schedule.routes.js
 * @description Schedule template, group assignment and schedule view endpoints.
 */

const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const asyncHandler = require("../utils/asyncHandler");
const { Role } = require("../models/enums");
const controller = require("../controllers/schedule.controller");
const { createTemplateSchema, updateTemplateSchema, assignGroupSchema } = require("../validators/schedule.validator");

const coordinator = requireRole(Role.COORDINATOR);
const staff = requireRole(Role.ADVISOR, Role.COORDINATOR, Role.ADMINISTRATOR);

// Scoped to this router's paths so unknown routes still fall through to the 404 handler.
router.use(["/schedule-templates", "/students", "/schedules"], asyncHandler(authenticate));

router.get("/schedule-templates", coordinator, asyncHandler(controller.listTemplates));
router.post("/schedule-templates", coordinator, validate(createTemplateSchema), asyncHandler(controller.createTemplate));
router.get("/schedule-templates/options", coordinator, asyncHandler(controller.listOptions));
router.get("/schedule-templates/:templateId", coordinator, asyncHandler(controller.getTemplate));
router.patch(
  "/schedule-templates/:templateId",
  coordinator,
  validate(updateTemplateSchema),
  asyncHandler(controller.updateTemplate),
);

router.put(
  "/students/:studentId/standard-schedule",
  coordinator,
  validate(assignGroupSchema),
  asyncHandler(controller.assignGroup),
);

router.get("/schedules/me", requireRole(Role.STUDENT), asyncHandler(controller.getMySchedule));
router.get("/students/:studentId/schedule", staff, asyncHandler(controller.getStudentSchedule));

module.exports = router;
