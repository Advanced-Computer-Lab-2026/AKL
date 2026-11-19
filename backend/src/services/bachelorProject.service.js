/**
 * @file bachelorProject.service.js
 * @description Req 60: an Advisor or Coordinator adds the bachelor project to an eligible advising
 * student's schedule and chooses whether it is taken in Winter or Spring. The project is a marker on
 * the schedule (SchemaPlan.md section 7.2), not a course: it holds no slot or seat. While it is on the
 * schedule the student's allowance is used up, so every other course is extra hours and goes through
 * the extra-hours approval and payment flow (extraHoursRules.service.js, advisingLifecycle.service.js).
 */

const mongoose = require("mongoose");
const M = require("../models");
const E = require("../models/enums");
const {
  MAX_CORE_WITH_PROJECT,
  MAX_HUMANITIES_WITH_PROJECT,
} = require("../utils/bachelorProject");
const { getCurrentTerm } = require("../utils/term");
const R = require("./extraHoursRules.service");
const { getBachelorEligibility } = require("./bachelorEligibility.service");

const { fail } = R;

/** The project can only change while the schedule is still being drafted. */
const EDITABLE_STATUSES = Object.freeze([
  E.AdvisingWorkflowStatus.NOT_STARTED,
  E.AdvisingWorkflowStatus.DRAFT,
  E.AdvisingWorkflowStatus.REOPENED,
]);

const SEASONS = Object.values(E.BachelorProjectSeason);

const checkId = (studentId) => {
  if (!mongoose.isValidObjectId(studentId)) fail("Invalid student ID.", "INVALID_STUDENT_ID", 400);
};

const log = (actor, schedule, action, details, session) =>
  M.ActivityLog.create(
    [
      {
        actor: actor._id,
        actorSnapshot: { fullName: actor.fullName, email: actor.email, role: actor.role },
        action,
        entityType: "schedules",
        entityId: schedule._id,
        student: schedule.student,
        term: schedule.term,
        details,
      },
    ],
    { session },
  );

/** Why the project can't change now, or null while the schedule is still being drafted. */
const editBlockFor = (schedule) => {
  if (!schedule || EDITABLE_STATUSES.includes(schedule.workflowStatus)) return null;
  return schedule.workflowStatus === E.AdvisingWorkflowStatus.PROCESSED
    ? "This schedule has been processed and is final. Reopen it to change the bachelor project."
    : "The bachelor project can only change while the schedule is a draft.";
};

const assertEditable = (schedule) => {
  const block = editBlockFor(schedule);
  if (block) fail(block, "INVALID_WORKFLOW_STATE");
};

/**
 * The student's bachelor-project state: the project if there is one, eligibility with what is
 * missing, and whether it can change now.
 *
 * @param {Object} actor - The signed-in Advisor or Coordinator.
 * @param {string} studentId - An ADVISING student's user id.
 */
const getBachelorProject = async (actor, studentId) => {
  checkId(studentId);
  await R.assertStaff(actor);
  const student = await R.studentFor(studentId);
  const term = await getCurrentTerm();
  const schedule = await M.Schedule.findOne({
    student: student._id,
    term: term._id,
    scheduleType: E.ScheduleType.ADVISING,
  }).lean();

  const editBlock = editBlockFor(schedule);
  return {
    project: schedule?.bachelorProject?.season
      ? { season: schedule.bachelorProject.season, addedAt: schedule.bachelorProject.addedAt }
      : null,
    eligibility: await getBachelorEligibility(student),
    seasons: SEASONS,
    limits: { maxCore: MAX_CORE_WITH_PROJECT, maxHumanities: MAX_HUMANITIES_WITH_PROJECT },
    workflowStatus: schedule?.workflowStatus ?? E.AdvisingWorkflowStatus.NOT_STARTED,
    canEdit: editBlock === null,
    editBlock,
  };
};

/**
 * Adds the bachelor project to the student's schedule for the current term, or changes its season.
 * The student must be eligible (Req 59) and the schedule still a draft. A student with no schedule
 * yet gets a draft that holds only the project.
 *
 * @param {Object} actor - The signed-in Advisor or Coordinator.
 * @param {string} studentId
 * @param {string} season - WINTER or SPRING.
 * @returns {Promise<Object>} What `getBachelorProject` returns afterwards.
 */
const setBachelorProject = async (actor, studentId, season) => {
  checkId(studentId);
  await R.transaction(async (session) => {
    await R.assertStaff(actor, session);
    const student = await R.studentFor(studentId, session);
    const term = await R.termFor((await getCurrentTerm())._id, session);
    let schedule = await M.Schedule.findOne({
      student: student._id,
      term: term._id,
    }).session(session);
    if (schedule && schedule.scheduleType !== E.ScheduleType.ADVISING) {
      fail("Only advising students have a bachelor project.", "STUDENT_NOT_FOUND", 404);
    }
    assertEditable(schedule);

    const previous = schedule?.bachelorProject?.season;
    if (previous === season) return;

    const eligibility = await getBachelorEligibility(student);
    if (!eligibility.isEligible) {
      fail(`This student is not eligible for the bachelor project. ${eligibility.reasons.join(" ")}`, "NOT_ELIGIBLE");
    }

    schedule ||= new M.Schedule({
      student: student._id,
      term: term._id,
      scheduleType: E.ScheduleType.ADVISING,
      createdBy: actor._id,
    });
    schedule.workflowStatus = E.AdvisingWorkflowStatus.DRAFT;
    schedule.bachelorProject = { season, addedBy: actor._id, addedAt: new Date() };
    await R.fence(schedule, actor, session);
    await log(actor, schedule, "BACHELOR_PROJECT_SET", { season, previous }, session);
  });
  return getBachelorProject(actor, studentId);
};

/**
 * Takes the bachelor project off the student's schedule (while it is still a draft). The allowance
 * is theirs again, and courses that were extra hours only because of the project stay as they are.
 */
const removeBachelorProject = async (actor, studentId) => {
  checkId(studentId);
  await R.transaction(async (session) => {
    await R.assertStaff(actor, session);
    const student = await R.studentFor(studentId, session);
    const term = await getCurrentTerm();
    const schedule = await M.Schedule.findOne({
      student: student._id,
      term: term._id,
      scheduleType: E.ScheduleType.ADVISING,
    }).session(session);
    if (!schedule?.bachelorProject?.season) {
      fail("This schedule has no bachelor project.", "NO_BACHELOR_PROJECT", 404);
    }
    assertEditable(schedule);

    const { season } = schedule.bachelorProject;
    schedule.bachelorProject = undefined;
    await R.fence(schedule, actor, session);
    await log(actor, schedule, "BACHELOR_PROJECT_REMOVED", { season }, session);
  });
  return getBachelorProject(actor, studentId);
};

module.exports = { getBachelorProject, removeBachelorProject, setBachelorProject };
