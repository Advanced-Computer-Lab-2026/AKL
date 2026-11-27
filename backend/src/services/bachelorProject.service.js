/**
 * @file bachelorProject.service.js
 * @description Req 60: an Advisor or Coordinator adds the bachelor project to an eligible advising
 * student's schedule and chooses whether it is taken in Winter or Spring. The choice names one term
 * and is stored on the student (SchemaPlan.md section 7.2); the project is not a course and holds no
 * slot or seat. In that term the courses taken with it are extra hours (the usable allowance is 0)
 * and go through the extra-hours approval and payment flow (extraHoursRules.service.js,
 * advisingLifecycle.service.js). In any other term the schedule is not affected.
 */

const mongoose = require("mongoose");
const M = require("../models");
const E = require("../models/enums");
const {
  MAX_CORE_WITH_PROJECT,
  MAX_HUMANITIES_WITH_PROJECT,
  projectAcademicYear,
  projectInTerm,
  projectTiming,
} = require("../utils/bachelorProject");
const { getCurrentTerm } = require("../utils/term");
const R = require("./extraHoursRules.service");
const { getBachelorEligibility } = require("./bachelorEligibility.service");

const { fail } = R;

/** This term's project can only change while its schedule is still being drafted. */
const EDITABLE_STATUSES = Object.freeze([
  E.AdvisingWorkflowStatus.NOT_STARTED,
  E.AdvisingWorkflowStatus.DRAFT,
  E.AdvisingWorkflowStatus.REOPENED,
]);

const SEASONS = Object.values(E.BachelorProjectSeason);

const checkId = (studentId) => {
  if (!mongoose.isValidObjectId(studentId)) fail("Invalid student ID.", "INVALID_STUDENT_ID", 400);
};

/** Recorded on this term's schedule when the change touches it, and on the student otherwise. */
const log = (actor, { student, term, schedule }, action, details, session) =>
  M.ActivityLog.create(
    [
      {
        actor: actor._id,
        actorSnapshot: { fullName: actor.fullName, email: actor.email, role: actor.role },
        action,
        entityType: schedule ? "schedules" : "users",
        entityId: schedule?._id ?? student._id,
        student: student._id,
        term: term._id,
        details,
      },
    ],
    { session },
  );

/** Why this term's project can't change now, or null while the schedule is still being drafted. */
const editBlockFor = (schedule) => {
  if (!schedule || EDITABLE_STATUSES.includes(schedule.workflowStatus)) return null;
  return schedule.workflowStatus === E.AdvisingWorkflowStatus.PROCESSED
    ? "This schedule has been processed and is final. Reopen it to change this term's bachelor project."
    : "This term's bachelor project can only change while the schedule is a draft.";
};

const assertEditable = (schedule) => {
  const block = editBlockFor(schedule);
  if (block) fail(block, "INVALID_WORKFLOW_STATE");
};

/** The student's schedule for `term`; only an advising one can have the project. */
const findSchedule = async (student, term, session) => {
  const schedule = await M.Schedule.findOne({ student: student._id, term: term._id }).session(session);
  if (schedule && schedule.scheduleType !== E.ScheduleType.ADVISING) {
    fail("Only advising students have a bachelor project.", "STUDENT_NOT_FOUND", 404);
  }
  return schedule;
};

/**
 * The student's bachelor-project state: the project and its term if there is one, eligibility with
 * what is missing, the terms that can be chosen and what can change now. A change that gives this
 * term the project or takes it away needs this term's schedule to be a draft; one that only
 * concerns another term is always open.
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

  const saved = student.studentProfile.bachelorProject;
  const project = saved?.season
    ? {
        season: saved.season,
        academicYear: saved.academicYear,
        addedAt: saved.addedAt,
        timing: projectTiming(saved, term),
      }
    : null;
  const block = editBlockFor(schedule);
  const takenThisTerm = project?.timing === "THIS_TERM";
  const options = SEASONS.map((season) => {
    const isThisTerm = season === term.season;
    return {
      season,
      academicYear: projectAcademicYear(season, term),
      isThisTerm,
      canChoose: !block || (!isThisTerm && !takenThisTerm),
    };
  });
  const canRemove = Boolean(project) && (!block || !takenThisTerm);
  const isBlocked = options.some((option) => !option.canChoose) || (Boolean(project) && !canRemove);

  return {
    project,
    term: { season: term.season, academicYear: term.academicYear },
    eligibility: await getBachelorEligibility(student),
    options,
    limits: { maxCore: MAX_CORE_WITH_PROJECT, maxHumanities: MAX_HUMANITIES_WITH_PROJECT },
    workflowStatus: schedule?.workflowStatus ?? E.AdvisingWorkflowStatus.NOT_STARTED,
    canRemove,
    editBlock: isBlocked ? block : null,
  };
};

/**
 * Adds the bachelor project, or moves it, to the next term of `season` (counting the current one).
 * The student must be eligible (Req 59). When that is the current term, its schedule must be a
 * draft, and a student with none yet gets a draft that holds only the project. A later term is
 * only recorded: this term's schedule keeps its hours and courses.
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
    R.assertAssignedAdvisor(actor, student);
    const term = await getCurrentTerm();
    let schedule = await findSchedule(student, term, session);

    const choice = { season, academicYear: projectAcademicYear(season, term) };
    const previous = student.studentProfile.bachelorProject;
    const isSame = previous?.season === season && previous.academicYear === choice.academicYear;
    const isThisTerm = projectTiming(choice, term) === "THIS_TERM";
    // A project saved earlier may reach its term before there is a draft: choosing it again makes one.
    if (isSame && !(isThisTerm && !schedule)) return;

    // Whether this term gains or loses the project, which is what its schedule depends on.
    const changesThisTerm = isThisTerm || Boolean(projectInTerm(student, term));
    if (changesThisTerm) {
      await R.termFor(term._id, session, isThisTerm);
      assertEditable(schedule);
    }

    const eligibility = await getBachelorEligibility(student);
    if (!eligibility.isEligible) {
      fail(`This student is not eligible for the bachelor project. ${eligibility.reasons.join(" ")}`, "NOT_ELIGIBLE");
    }

    await M.User.updateOne(
      { _id: student._id },
      { $set: { "studentProfile.bachelorProject": { ...choice, addedBy: actor._id, addedAt: new Date() } } },
      { session, runValidators: true },
    );
    if (isThisTerm) {
      schedule ||= new M.Schedule({
        student: student._id,
        term: term._id,
        scheduleType: E.ScheduleType.ADVISING,
        createdBy: actor._id,
      });
      schedule.workflowStatus = E.AdvisingWorkflowStatus.DRAFT;
    }
    // Fencing makes an edit or processing of this term's schedule running now retry on the new rules.
    const touched = changesThisTerm ? schedule : null;
    if (touched) await R.fence(touched, actor, session);
    await log(
      actor,
      { student, term, schedule: touched },
      "BACHELOR_PROJECT_SET",
      { ...choice, previous: previous?.season },
      session,
    );
  });
  return getBachelorProject(actor, studentId);
};

/**
 * Takes the bachelor project away. If it is this term's, the schedule must be a draft; the
 * allowance is then the student's again, and courses that were extra hours only because of the
 * project stay as they are. A project saved for another term can go at any time.
 */
const removeBachelorProject = async (actor, studentId) => {
  checkId(studentId);
  await R.transaction(async (session) => {
    await R.assertStaff(actor, session);
    const student = await R.studentFor(studentId, session);
    R.assertAssignedAdvisor(actor, student);
    const project = student.studentProfile.bachelorProject;
    if (!project?.season) {
      fail("This student has no bachelor project.", "NO_BACHELOR_PROJECT", 404);
    }
    const term = await getCurrentTerm();
    const isThisTerm = Boolean(projectInTerm(student, term));
    const schedule = isThisTerm ? await findSchedule(student, term, session) : null;
    if (isThisTerm) assertEditable(schedule);
    const { season, academicYear } = project;

    await M.User.updateOne(
      { _id: student._id },
      { $unset: { "studentProfile.bachelorProject": 1 } },
      { session },
    );
    if (schedule) await R.fence(schedule, actor, session);
    await log(actor, { student, term, schedule }, "BACHELOR_PROJECT_REMOVED", { season, academicYear }, session);
  });
  return getBachelorProject(actor, studentId);
};

module.exports = { getBachelorProject, removeBachelorProject, setBachelorProject };
