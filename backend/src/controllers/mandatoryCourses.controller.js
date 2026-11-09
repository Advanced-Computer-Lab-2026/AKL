/**
 * @file mandatoryCourses.controller.js
 * @description HTTP handlers for an advising student's mandatory-course
 * candidates (Req 45) and requests to remove one. Advisors and coordinators only.
 */

const asyncHandler = require("../utils/asyncHandler");
const { getMandatoryCourses } = require("../services/mandatoryCourses.service");
const { getEligibleCourses } = require("../services/eligibleCourses.service");
const { createRemovalRequest, decideRemovalRequest, listRemovalRequests } = require("../services/mandatoryRemoval.service");

/** GET /api/students/:studentId/mandatory-courses */
const getStudentMandatoryCourses = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getMandatoryCourses(req.params.studentId) });
});

/** POST /api/students/:studentId/mandatory-courses/:courseId/removal-requests (advisor) */
const requestRemoval = asyncHandler(async (req, res) => {
  const { studentId, courseId } = req.params;
  res.status(201).json({ success: true, data: await createRemovalRequest(req.user, studentId, courseId, req.body) });
});

/** PATCH /api/students/:studentId/mandatory-courses/removal-requests/:requestId (coordinator) */
const decideRemoval = asyncHandler(async (req, res) => {
  const { studentId, requestId } = req.params;
  res.json({ success: true, data: await decideRemovalRequest(req.user, studentId, requestId, req.body.decision, req.body.responseNote) });
});

/** GET /api/students/:studentId/eligible-courses */
const getStudentEligibleCourses = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getEligibleCourses(req.params.studentId) });
});

/** GET /api/students/mandatory-removal-requests (coordinator) */
const listRequests = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await listRemovalRequests(req.query)) });
});

module.exports = { getStudentMandatoryCourses, getStudentEligibleCourses, requestRemoval, decideRemoval, listRequests };
