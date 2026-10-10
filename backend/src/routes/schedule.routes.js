/**
 * @file schedule.routes.js
 * @description Group schedule, schedule template, template assignment and schedule view endpoints.
 */

const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const asyncHandler = require("../utils/asyncHandler");
const { Role } = require("../models/enums");
const controller = require("../controllers/schedule.controller");
const {
  createGroupSchema,
  updateGroupSchema,
  createTemplateSchema,
  updateTemplateSchema,
  assignTemplateSchema,
  saveDraftSchema,
  listQuerySchema,
} = require("../validators/schedule.validator");

const coordinator = requireRole(Role.COORDINATOR);
const staff = requireRole(Role.ADVISOR, Role.COORDINATOR, Role.ADMINISTRATOR);

// Scoped to this router's paths so unknown routes still fall through to the 404 handler.
router.use(["/group-schedules", "/schedule-templates", "/students", "/schedules"], asyncHandler(authenticate));

router.get("/group-schedules", coordinator, validate(listQuerySchema, "query"), asyncHandler(controller.listGroups));
router.post("/group-schedules", coordinator, validate(createGroupSchema), asyncHandler(controller.createGroup));
router.get("/group-schedules/:groupId", coordinator, asyncHandler(controller.getGroup));
router.patch(
  "/group-schedules/:groupId",
  coordinator,
  validate(updateGroupSchema),
  asyncHandler(controller.updateGroup),
);
router.delete("/group-schedules/:groupId", coordinator, asyncHandler(controller.deleteGroup));

router.get("/schedule-templates", coordinator, validate(listQuerySchema, "query"), asyncHandler(controller.listTemplates));
router.post("/schedule-templates", coordinator, validate(createTemplateSchema), asyncHandler(controller.createTemplate));
router.get("/schedule-templates/options", coordinator, asyncHandler(controller.listOptions));
router.get("/schedule-templates/:templateId", coordinator, asyncHandler(controller.getTemplate));
router.patch(
  "/schedule-templates/:templateId",
  coordinator,
  validate(updateTemplateSchema),
  asyncHandler(controller.updateTemplate),
);
router.delete("/schedule-templates/:templateId", coordinator, asyncHandler(controller.deleteTemplate));

router.put(
  "/students/:studentId/standard-schedule",
  coordinator,
  validate(assignTemplateSchema),
  asyncHandler(controller.assignTemplate),
);

router.get("/schedules/options", requireRole(Role.ADVISOR, Role.COORDINATOR), asyncHandler(controller.listOptions));
router.put(
  "/students/:studentId/draft-schedule",
  requireRole(Role.ADVISOR, Role.COORDINATOR),
  validate(saveDraftSchema),
  asyncHandler(controller.saveDraft),
);

router.post(
  "/students/:studentId/schedule/ready",
  requireRole(Role.ADVISOR, Role.COORDINATOR),
  asyncHandler(controller.markReady),
);
router.get("/schedules/me", requireRole(Role.STUDENT), asyncHandler(controller.getMySchedule));
router.get("/students/:studentId/schedule", staff, asyncHandler(controller.getStudentSchedule));

module.exports = router;
