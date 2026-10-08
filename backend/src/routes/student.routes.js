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

/**
 * GET /api/students/me/courses/:courseId (Req 33): the lecture, tutorial and lab
 * ASSIGNED to the student for one registered course (never all of the course's groups).
 *
 * CONTRACT for teammates' features:
 * - Assigned slots come from schedules.entries[].lectureSlot / tutorialSlot /
 *   labSlot -> slotGroups. Req 30 sets them for normal students (from the
 *   group's template); Reqs 76-78 set them for advising students.
 * - A slot is shown only if it is a group of the matching type, of the entry's
 *   offering, in the schedule's term. Anything else is skipped with a warning.
 * - Same visibility rule as the course list: REGISTERED_COURSES_VISIBILITY in
 *   services/studentCourses.service.js. A course the student can't see is a 404.
 */
router.get(
  "/me/courses/:courseId",
  authenticate,
  requireRole(Role.STUDENT),
  studentCoursesController.getMyCourseDetails,
);

module.exports = router;
