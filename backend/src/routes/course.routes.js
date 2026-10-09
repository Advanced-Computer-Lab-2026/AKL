/**
 * @file course.routes.js
 * @description Course catalogue endpoints, mounted at /api/courses.
 */

const express = require("express");
const { Role } = require("../models/enums");
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const asyncHandler = require("../utils/asyncHandler");
const courseController = require("../controllers/course.controller");
const courseImportController = require("../controllers/courseImport.controller");
const {
  createCourseSchema,
  listCoursesQuerySchema,
  updateCourseSchema,
} = require("../validators/course.validator");

const router = express.Router();

/**
 * POST /api/courses/import (Req 47): import course records from a CSV file.
 * ADMINISTRATOR only; every other role gets 403. The CSV is sent as the raw
 * request body (Content-Type: text/csv), parsed only after the role check.
 */
router.post(
  "/import",
  authenticate,
  requireRole(Role.ADMINISTRATOR),
  express.text({ type: ["text/csv", "text/plain", "application/csv"], limit: "2mb" }),
  courseImportController.importCourses,
);

// Catalogue CRUD (Req 19-22). Registered after /import so that path isn't read as a :courseId.
router.use(authenticate, requireRole(Role.ADMINISTRATOR));

router.post("/", validate(createCourseSchema), asyncHandler(courseController.createCourse));
router.get(
  "/",
  validate(listCoursesQuerySchema, "query"),
  asyncHandler(courseController.listCourses),
);
router.get("/:courseId", asyncHandler(courseController.getCourse));
router.patch(
  "/:courseId",
  validate(updateCourseSchema),
  asyncHandler(courseController.updateCourse),
);
router.delete("/:courseId", asyncHandler(courseController.deleteCourse));

module.exports = router;
