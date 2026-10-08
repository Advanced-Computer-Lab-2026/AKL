/**
 * @file academicTerm.routes.js
 * @description Academic term endpoints (Req 17-18), mounted at /api/academic-terms.
 * ADMINISTRATOR only; every other role gets 403.
 */

const router = require("express").Router();
const { Role } = require("../models/enums");
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const asyncHandler = require("../utils/asyncHandler");
const controller = require("../controllers/academicTerm.controller");
const {
  createTermSchema,
  updateTermSchema,
} = require("../validators/academicTerm.validator");

router.use(authenticate, requireRole(Role.ADMINISTRATOR));

router.get("/", asyncHandler(controller.listTerms));
router.post("/", validate(createTermSchema), asyncHandler(controller.createTerm));
router.get("/:termId", asyncHandler(controller.getTerm));
router.patch(
  "/:termId",
  validate(updateTermSchema),
  asyncHandler(controller.updateTerm),
);

module.exports = router;
