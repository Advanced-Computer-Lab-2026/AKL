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
const calendarSyncController = require("../controllers/calendarSync.controller");
const {
  createGroupSchema,
  updateGroupSchema,
  createTemplateSchema,
  updateTemplateSchema,
  assignTemplateSchema,
  saveDraftSchema,
  generateGroupsSchema,
  generateTemplatesSchema,
  generateDemoSchema,
  autoDraftSchema,
  listQuerySchema,
  scheduleHistoryQuerySchema,
} = require("../validators/schedule.validator");
const {
  oauthUrlQuerySchema,
  oauthCallbackSchema,
  syncScheduleSchema,
  disconnectQuerySchema,
} = require("../validators/calendarSync.validator");

const coordinator = requireRole(Role.COORDINATOR);
const staff = requireRole(Role.ADVISOR, Role.COORDINATOR, Role.ADMINISTRATOR);

// Scoped to this router's paths so unknown routes still fall through to the 404 handler.
router.use(
  ["/group-schedules", "/schedule-templates", "/schedule-generator", "/students", "/schedules"],
  asyncHandler(authenticate),
);

/**
 * Coordinator generators, separate for groups and templates (a group's lectures are fixed once it has templates):
 * - POST /api/schedule-generator/groups/preview and /groups { major, semester, cohortSize = 480, groupCount? }:
 *   plans / creates the group schedules (lectures only). The preview returns `minimumGroups` and saves nothing.
 *   Errors: 404 NO_OFFERINGS, 409 GROUP_EXISTS, 409 INSUFFICIENT_CAPACITY (details.minimum).
 * - POST /api/schedule-generator/templates/preview and /templates { ..., templatesPerGroup? }: plans / creates
 *   UNPUBLISHED templates for the saved groups. The preview returns `minimumTemplatesPerGroup` and saves nothing.
 *   Errors: 404 NO_GROUPS, 409 TEMPLATES_EXIST, 409 INSUFFICIENT_CAPACITY (details.minimum).
 */
router.post(
  "/schedule-generator/groups/preview",
  coordinator,
  validate(generateGroupsSchema),
  asyncHandler(controller.previewGroups),
);
router.post("/schedule-generator/groups", coordinator, validate(generateGroupsSchema), asyncHandler(controller.generateGroups));
router.post(
  "/schedule-generator/templates/preview",
  coordinator,
  validate(generateTemplatesSchema),
  asyncHandler(controller.previewTemplates),
);
router.post(
  "/schedule-generator/templates",
  coordinator,
  validate(generateTemplatesSchema),
  asyncHandler(controller.generateTemplates),
);

// Demo mode: groups and templates planned together, saved nowhere (the browser keeps them).
router.post("/schedule-generator/demo", coordinator, validate(generateDemoSchema), asyncHandler(controller.previewDemo));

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
/**
 * GET /api/schedules/history?page=1&limit=10&studentId=<user id>
 * Coordinator/admin audit history for processed and reopened advising schedules.
 */
router.get(
  "/schedules/history/export/csv",
  requireRole(Role.COORDINATOR, Role.ADMINISTRATOR),
  validate(scheduleHistoryQuerySchema, "query"),
  asyncHandler(controller.exportScheduleHistoryCsv),
);
router.get(
  "/schedules/history/export",
  requireRole(Role.COORDINATOR, Role.ADMINISTRATOR),
  validate(scheduleHistoryQuerySchema, "query"),
  asyncHandler(controller.exportScheduleHistory),
);
router.get(
  "/schedules/history",
  requireRole(Role.COORDINATOR, Role.ADMINISTRATOR),
  validate(scheduleHistoryQuerySchema, "query"),
  asyncHandler(controller.getScheduleHistory),
);
router.put(
  "/students/:studentId/draft-schedule",
  requireRole(Role.ADVISOR, Role.COORDINATOR),
  validate(saveDraftSchema),
  asyncHandler(controller.saveDraft),
);

/**
 * POST /api/students/:studentId/auto-draft: builds (or with { dryRun: true } only previews) an advising
 * student's draft: mandatory courses, then the semester's courses, fewest gaps, { reserveHours = 6 } kept free.
 */
router.post(
  "/students/:studentId/auto-draft",
  requireRole(Role.ADVISOR, Role.COORDINATOR),
  validate(autoDraftSchema),
  asyncHandler(controller.autoDraft),
);

router.post(
  "/students/:studentId/schedule/ready",
  requireRole(Role.ADVISOR, Role.COORDINATOR),
  asyncHandler(controller.markReady),
);
router.get("/schedules/me", requireRole(Role.STUDENT), asyncHandler(controller.getMySchedule));
/**
 * GET /api/schedules/me/swap-options (Req 34): a NORMAL student's whole-schedule
 * swap options. Each is a PUBLISHED template of the current term, for the
 * student's major and semester, whose course set exactly equals the student's
 * (compared by course id), excluding the student's own template. Sorted by group
 * number then tutorial. Response: { success, data: { term, current:
 * { templateId, groupNumber, tutorial }, options: [{ templateId, groupNumber,
 * tutorial, courses, week, daysOff }] } }. Read-only; no capacity numbers.
 * Errors: 401 no token; 403 FORBIDDEN for other roles and advising students;
 * 404 NO_ACTIVE_TERM; 404 SCHEDULE_NOT_FOUND when the student has no schedule.
 */
router.get("/schedules/me/swap-options", requireRole(Role.STUDENT), asyncHandler(controller.getMySwapOptions));

/**
 * Req 116: Third-party calendar OAuth 2.0 connection and processed schedule synchronization.
 */
router.get(
  "/schedules/me/calendar/status",
  requireRole(Role.STUDENT),
  asyncHandler(calendarSyncController.getStatus),
);
router.get(
  "/schedules/me/calendar/oauth-url",
  requireRole(Role.STUDENT),
  validate(oauthUrlQuerySchema, "query"),
  asyncHandler(calendarSyncController.getOAuthUrl),
);
router.post(
  "/schedules/me/calendar/callback",
  requireRole(Role.STUDENT),
  validate(oauthCallbackSchema),
  asyncHandler(calendarSyncController.handleCallback),
);
router.post(
  "/schedules/me/calendar/sync",
  requireRole(Role.STUDENT),
  validate(syncScheduleSchema),
  asyncHandler(calendarSyncController.syncSchedule),
);
router.delete(
  "/schedules/me/calendar/connection",
  requireRole(Role.STUDENT),
  validate(disconnectQuerySchema, "query"),
  asyncHandler(calendarSyncController.disconnect),
);

router.get("/students/:studentId/schedule", staff, asyncHandler(controller.getStudentSchedule));

module.exports = router;
