const express = require("express");
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const validator = require("../validators/courseOffering.validator");
const courseOfferingController = require("../controllers/courseOffering.controller");

const router = express.Router();
const asyncHandler = require('../utils/asyncHandler');
const copy = require('../services/courseOfferingCopy.service');
const requestValidator = require('../validators/scheduleRequest.validator');
router.post('/duplicate', authenticate, requireRole('ADMINISTRATOR'), validate(requestValidator.duplicate),
  asyncHandler(async (req, res) => res.status(201).json({ success: true, data: await copy.duplicateOfferings(req.user, req.body) })));
router.get('/:id/conflicts', authenticate, requireRole('ADMINISTRATOR'), asyncHandler(async (req, res) => {
  const offering = await require('../services/courseOffering.service').getOfferingById(req.params.id);
  res.json({ success: true, data: await copy.findOfferingConflicts(offering.term._id || offering.term, [req.params.id]) });
}));

router
  .route("/")
  .post(
    authenticate,
    requireRole("ADMINISTRATOR"),
    validate(validator.createOffering.shape.body, "body"),
    courseOfferingController.createOffering
  )
  .get(
    authenticate,
    validate(validator.getOfferings.shape.query, "query"),
    courseOfferingController.getOfferings
  );

router.get(
  "/instructors",
  authenticate,
  courseOfferingController.getInstructors
);

router
  .route("/:id")
  .get(
    authenticate,
    courseOfferingController.getOfferingById
  )
  .put(
    authenticate,
    requireRole("ADMINISTRATOR"),
    validate(validator.updateOffering.shape.body, "body"),
    courseOfferingController.updateOffering
  )
  .delete(
    authenticate,
    requireRole("ADMINISTRATOR"),
    courseOfferingController.deleteOffering
  );

router
  .route("/:id/publish")
  .put(
    authenticate,
    requireRole("ADMINISTRATOR"),
    validate(validator.publishOffering.shape.body, "body"),
    courseOfferingController.publishOffering
  );

router
  .route("/:id/slots")
  .post(
    authenticate,
    requireRole("ADMINISTRATOR"),
    validate(validator.createSlot.shape.body, "body"),
    courseOfferingController.createSlot
  );

router
  .route("/:id/slots/:slotId")
  .put(
    authenticate,
    requireRole("ADMINISTRATOR"),
    validate(validator.updateSlot.shape.body, "body"),
    courseOfferingController.updateSlot
  )
  .delete(
    authenticate,
    requireRole("ADMINISTRATOR"),
    courseOfferingController.deleteSlot
  );

module.exports = router;
