/**
 * @file advisor.routes.js
 * @description Routes for advisor management, mounted at /api/advisors.
 */

const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const { Role } = require("../models/enums");
const { addAdvisorSchema, removeAdvisorSchema } = require("../validators/advisor.validator");
const advisorController = require("../controllers/advisor.controller");

router.post(
  "/",
  authenticate,
  requireRole(Role.COORDINATOR),
  validate(addAdvisorSchema),
  advisorController.addAdvisor,
);

router.delete(
  "/:email",
  authenticate,
  requireRole(Role.COORDINATOR),
  advisorController.removeAdvisor,
);

module.exports = router;
