const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const asyncHandler = require("../utils/asyncHandler");
const { Role } = require("../models/enums");
const querySchema = require("../validators/extraHoursFinancialRecords.validator");
const controller = require("../controllers/extraHoursFinancialRecords.controller");

router.get(
  "/export/pdf",
  authenticate,
  requireRole(Role.COORDINATOR, Role.ADMINISTRATOR),
  validate(querySchema, "query"),
  asyncHandler(controller.exportPdf),
);

router.get(
  "/export",
  authenticate,
  requireRole(Role.COORDINATOR, Role.ADMINISTRATOR),
  validate(querySchema, "query"),
  asyncHandler(controller.exportCsv),
);

router.get(
  "/",
  authenticate,
  requireRole(Role.COORDINATOR, Role.ADMINISTRATOR),
  validate(querySchema, "query"),
  asyncHandler(controller.list),
);

module.exports = router;
