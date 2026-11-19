/**
 * @file advisingSummary.service.js
 * @description Req 59: an advising student's advising reason, system-calculated credit-hour
 * allowance, schedule status and bachelor-project eligibility, for Advisors, Coordinators and
 * Administrators. Everything is calculated from the database; nothing is chosen by hand.
 */

const { Schedule } = require("../models");
const { AcademicStanding, Role } = require("../models/enums");
const AppError = require("../utils/AppError");
const { getBlockingInfo } = require("../utils/blockingStep");
const {
  PROBATION_GPA,
  isOnProbation,
  probationAllowanceFor,
  standardAllowanceFor,
} = require("../utils/creditHours");
const { getCurrentTerm } = require("../utils/term");
const { findAdvisingStudent } = require("./academicHistory.service");
const { getBachelorEligibility } = require("./bachelorEligibility.service");
const { calculateWorkflowStatuses } = require("./workflowStatus.service");
const { assertStaff } = require("./extraHoursRules.service");

/** Hard ceiling on a schedule's hours, however many are allowed. */
const MAX_HOURS = 34;

/**
 * The credit-hour allowance and how it came about, so the screen can show its working.
 * `allowed` is null for semesters 1-2, where the requirements define none.
 */
const describeCreditHours = (profile) => {
  const standard = standardAllowanceFor(profile.currentSemester);
  const probation = isOnProbation(profile);
  const byStanding = profile.academicStanding === AcademicStanding.PROBATION;
  return {
    semester: profile.currentSemester,
    standard,
    allowed: standard === null ? null : probation ? probationAllowanceFor(standard) : standard,
    isReduced: probation && standard !== null,
    probation: probation
      ? {
          reason: byStanding ? "STANDING" : "GPA",
          gpa: profile.gpa ?? null,
          threshold: PROBATION_GPA,
        }
      : null,
    // Probation students can't be given an increase.
    canReceiveExtraHours: !probation,
    maxHours: MAX_HOURS,
  };
};

/**
 * @param {{ _id: any, role: string }} actor - The signed-in Advisor, Coordinator or Administrator.
 * @param {string} studentId - An ADVISING student's user id.
 * @returns {Promise<Object>}
 * @throws {AppError} 400 malformed id, 403 inactive advisor, 404 not an advising student.
 */
const getAdvisingSummary = async (actor, studentId) => {
  // Administrators only view; an Advisor must still be active in the advising system.
  if (actor.role !== Role.ADMINISTRATOR) await assertStaff(actor);
  const student = await findAdvisingStudent(studentId);
  const profile = student.studentProfile;

  let term = null;
  try {
    term = await getCurrentTerm();
  } catch (err) {
    if (!(err instanceof AppError) || err.code !== "NO_ACTIVE_TERM") throw err;
  }
  const stored = term
    ? await Schedule.findOne({ student: student._id, term: term._id })
        .select("scheduleType workflowStatus statusUpdatedAt")
        .lean()
    : null;
  // The status is calculated from the draft, pending approvals, payment choice and processing.
  const schedule = stored && {
    ...stored,
    ...(await calculateWorkflowStatuses([stored])).get(String(stored._id)),
  };

  return {
    student: {
      id: String(student._id),
      studentId: profile.studentId ?? null,
      fullName: student.fullName,
      major: profile.major,
      currentSemester: profile.currentSemester,
      gpa: profile.gpa ?? null,
      academicStanding: profile.academicStanding,
    },
    advisingReason: profile.advisingReason ?? null,
    term: term ? { academicYear: term.academicYear, season: term.season } : null,
    schedule: {
      // No schedule this term means the advising workflow hasn't started.
      workflowStatus: schedule?.workflowStatus ?? "NOT_STARTED",
      lastUpdatedAt: schedule?.statusUpdatedAt ? new Date(schedule.statusUpdatedAt).toISOString() : null,
      blockingStep: getBlockingInfo(schedule ?? null, student),
    },
    creditHours: describeCreditHours(profile),
    bachelorProject: await getBachelorEligibility(student),
  };
};

module.exports = { describeCreditHours, getAdvisingSummary };
