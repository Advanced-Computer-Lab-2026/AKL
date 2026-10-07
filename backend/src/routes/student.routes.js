const router = require("express").Router();
const { Role } = require("../models/enums");
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const { accountStatusSchema } = require("../validators/student.validator");
const studentController = require("../controllers/student.controller");

const staff = [Role.COORDINATOR, Role.ADMINISTRATOR];

router.use(authenticate, requireRole(...staff));
router.get("/", studentController.listStudents);
router.get("/:studentId", studentController.getStudent);
router.patch(
  "/:studentId/account-status",
  requireRole(Role.ADMINISTRATOR),
  validate(accountStatusSchema),
  studentController.setAccountStatus,
);

module.exports = router;
