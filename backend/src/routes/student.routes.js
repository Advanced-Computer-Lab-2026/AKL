/**
 * @file student.routes.js
 * @description Student endpoints, mounted at /api/students.
 */

const router = require("express").Router();
const { Role } = require("../models/enums");
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const { accountStatusSchema } = require("../validators/student.validator");
const studentController = require("../controllers/student.controller");
const studentCoursesController = require("../controllers/studentCourses.controller");
const academicHistoryController = require("../controllers/academicHistory.controller");

const staff = [Role.COORDINATOR, Role.ADMINISTRATOR];
const advisingStaff = [Role.ADVISOR, Role.COORDINATOR];

router.get(
  "/me/courses",
  authenticate,
  requireRole(Role.STUDENT),
  studentCoursesController.getMyCourses,
);

router.get(
  "/me/courses/:courseId",
  authenticate,
  requireRole(Role.STUDENT),
  studentCoursesController.getMyCourseDetails,
);

router.get(
  "/me/academic-history",
  authenticate,
  requireRole(Role.STUDENT),
  academicHistoryController.getMyAcademicHistory,
);

router.get(
  "/me/transcripts",
  authenticate,
  requireRole(Role.STUDENT),
  academicHistoryController.getMyTranscriptYears,
);

router.get(
  "/me/transcripts/:academicYear",
  authenticate,
  requireRole(Role.STUDENT),
  academicHistoryController.getMyTranscript,
);

router.get(
  "/me/transcripts/:academicYear/pdf",
  authenticate,
  requireRole(Role.STUDENT),
  academicHistoryController.downloadMyTranscript,
);

router.get(
  "/:studentId/academic-history",
  authenticate,
  requireRole(...advisingStaff),
  academicHistoryController.getStudentAcademicHistory,
);

router.get(
  "/:studentId/transcripts",
  authenticate,
  requireRole(...advisingStaff),
  academicHistoryController.getStudentTranscriptYears,
);

router.get(
  "/:studentId/transcripts/:academicYear",
  authenticate,
  requireRole(...advisingStaff),
  academicHistoryController.getStudentTranscript,
);

router.get(
  "/:studentId/transcripts/:academicYear/pdf",
  authenticate,
  requireRole(...advisingStaff),
  academicHistoryController.downloadStudentTranscript,
);

router.get(
  "/",
  authenticate,
  requireRole(...staff),
  studentController.listStudents,
);
router.get(
  "/:studentId",
  authenticate,
  requireRole(...staff),
  studentController.getStudent,
);
router.patch(
  "/:studentId/account-status",
  authenticate,
  requireRole(...staff),
  requireRole(Role.ADMINISTRATOR),
  validate(accountStatusSchema),
  studentController.setAccountStatus,
);

module.exports = router;
