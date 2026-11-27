/**
 * @file creditHours.service.js
 * @description An advising student's credit-hour summary for the draft-schedule
 * editor: the standard allowance, the extra hours granted by approved and
 * settled extra-hours requests, and the absolute cap. Uses the same rules as
 * advisingLifecycle.validate, so the editor shows exactly the limit the server
 * enforces when the draft is marked ready or processed. The draft's selected
 * hours are computed client-side, live, from the ticked offerings.
 */

const mongoose = require("mongoose");
const M = require("../models");
const E = require("../models/enums");
const R = require("./extraHoursRules.service");
const AppError = require("../utils/AppError");
const { getCurrentTerm } = require("../utils/term");
const { MAX_CORE_WITH_PROJECT, MAX_HUMANITIES_WITH_PROJECT } = require("../utils/bachelorProject");

/** Hard ceiling on a schedule's hours, with or without extra hours. */
const MAX_HOURS = 34;

/**
 * @param {Object} actor - The signed-in advisor or coordinator.
 * @param {string} studentId - An ADVISING student's user id.
 * @returns {Promise<{allowed: number|null, bachelorProject?: {season: string}, extra: number,
 *   pendingExtra: number, maxHours: number, probation: boolean}>} `allowed` is null for semesters
 *   1-2, where the requirements define no allowance, and 0 in the term the student takes the
 *   bachelor project (then `bachelorProject` is present).
 * @throws {AppError} 400 malformed id, 403 inactive advisor, 404 not an advising student.
 */
const getCreditHours = async (actor, studentId) => {
  if (!mongoose.isValidObjectId(studentId)) {
    throw new AppError("Invalid student ID.", 400, "INVALID_STUDENT_ID");
  }
  await R.assertStaff(actor, null);
  const student = await R.studentFor(studentId, null);
  const term = await getCurrentTerm();

  let allowed = null;
  let probation = false;
  try {
    ({ standard: allowed, probation } = R.allowance(student.studentProfile));
  } catch (err) {
    if (err.code !== "ALLOWANCE_UNDEFINED") throw err;
  }

  const schedule = await M.Schedule.findOne({
    student: student._id,
    term: term._id,
    scheduleType: E.ScheduleType.ADVISING,
  });

  // Without a draft there can be no extra-hours requests for this term.
  const active = schedule ? await R.activeRequests(schedule, null) : [];
  const pending = schedule
    ? await M.ExtraHoursRequest.findOne({
        schedule: schedule._id,
        open: true,
      }).lean()
    : null;

  const hasProject = R.hasBachelorProject(student, term);
  return {
    // With a bachelor project every course is extra hours, so none of the allowance is usable (Req 60).
    allowed: R.allowanceWithProject(allowed, student, term),
    ...(hasProject && {
      bachelorProject: {
        season: student.studentProfile.bachelorProject.season,
        maxCore: MAX_CORE_WITH_PROJECT,
        maxHumanities: MAX_HUMANITIES_WITH_PROJECT,
      },
    }),
    extra: active.reduce(
      (sum, request) => sum + (request.requestedHours || 0),
      0,
    ),
    // Requested but not yet approved and settled: informational only.
    pendingExtra: pending?.requestedHours ?? 0,
    maxHours: MAX_HOURS,
    probation,
  };
};

module.exports = { getCreditHours, MAX_HOURS };
