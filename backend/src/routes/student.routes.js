/**
 * @file student.routes.js
 * @description Student-only endpoints. "me" always means the authenticated student.
 */

const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const { Role } = require("../models/enums");
const studentCoursesController = require("../controllers/studentCourses.controller");

/**
 * GET /api/students/me/courses (Req 32): the student's registered courses,
 * credit hours and total for the CURRENT term, derived from their schedule.
 *
 * CONTRACT for teammates' features (nothing here needs to change when they land):
 * - Req 30 (assign a student to a group) creates a `schedules` document:
 *   scheduleType STANDARD, the current `term`, `entries` with `course` and
 *   `offering` refs, workflowStatus SCHEDULE_ASSIGNED.
 * - Req 81 (process an advising schedule) sets an ADVISING schedule to
 *   PROCESSED. Until then the courses stay hidden from this page.
 * - Which statuses count as "registered" lives in ONE place:
 *   REGISTERED_COURSES_VISIBILITY in services/studentCourses.service.js.
 * - Nothing in this feature reads or writes `courseEnrollments`. That
 *   collection is advising-student academic history only (Req 54, 55).
 * - Extra-hours courses (Sprint 2, Reqs 83-92) become active only after
 *   payment or deferral, so they may need excluding here until then.
 */
router.get(
  "/me/courses",
  authenticate,
  requireRole(Role.STUDENT),
  studentCoursesController.getMyCourses,
);

module.exports = router;
