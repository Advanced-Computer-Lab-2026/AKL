const { resolveTutorialGroupNumber } = require("./tutorialSwapState.service");
/**
 * @file userProfile.service.js
 * @description Builds the safe user profile returned by the auth endpoints.
 * Fields are whitelisted, so passwordHash, OTP data and audit refs can never leak.
 */

const { AcademicTerm, Schedule, User } = require("../models");
const { AdvisingWorkflowStatus, StudentType } = require("../models/enums");
const AppError = require("../utils/AppError");
const { effectiveLoginStreak } = require("../utils/loginStreak");
const { resolveStudyGroup } = require("../utils/studyGroup");

/**
 * Shown to a NORMAL student who has no schedule for the current term yet (the
 * term started but the coordinator hasn't assigned a group). Derived from the
 * missing schedule: never stored and not a NormalWorkflowStatus value.
 */
const NOT_ASSIGNED_STATUS = "NOT_ASSIGNED";

/**
 * Schedule status for the current term. Derived, never stored on the user:
 * the current-term schedule's workflowStatus, or, when no schedule exists yet,
 * NOT_STARTED for advising students and NOT_ASSIGNED for normal students.
 *
 * @param {import("mongoose").Types.ObjectId|string} userId
 * @param {string} studentType - StudentType value.
 * @returns {Promise<string>}
 */
const getScheduleStatus = async (userId, studentType) =>
  (await getCurrentScheduleInfo(userId, studentType)).scheduleStatus;

/**
 * The current-term schedule's status (see getScheduleStatus) and the group it
 * places the student in: { groupNumber, tutorial }, or null with no schedule.
 *
 * @param {import("mongoose").Types.ObjectId|string} userId
 * @param {string} studentType - StudentType value.
 * @returns {Promise<{ scheduleStatus: string, scheduleGroup: { groupNumber: number|null, tutorial: string|null }|null }>}
 */
const getCurrentScheduleInfo = async (userId, studentType) => {
  const now = new Date();
  const term = await AcademicTerm.findOne({
    termStart: { $lte: now },
    termEnd: { $gte: now },
  })
    .sort({ termStart: -1 })
    .select("_id")
    .lean();

  const schedule = term
    ? await Schedule.findOne({ student: userId, term: term._id })
        .select("workflowStatus groupNumber template tutorialNumber tutorialGroupNumber entries")
        .populate({ path: "template", select: "templateIdentifier" })
        .lean()
    : null;

  const scheduleGroup = schedule
    ? {
        groupNumber: schedule.groupNumber ?? null,
        tutorialGroupNumber: await resolveTutorialGroupNumber(schedule) ?? null,
        tutorial: schedule.tutorialNumber != null ? String(schedule.tutorialNumber) : schedule.template?.templateIdentifier ?? null,
      }
    : null;

  if (schedule?.workflowStatus) {
    return { scheduleStatus: schedule.workflowStatus, scheduleGroup };
  }

  return {
    scheduleStatus:
      studentType === StudentType.ADVISING
        ? AdvisingWorkflowStatus.NOT_STARTED
        : NOT_ASSIGNED_STATUS,
    scheduleGroup,
  };
};

/**
 * The current advisor is the advisorHistory entry that hasn't ended
 * (SchemaPlan.md: StudentProfile.currentAdvisor).
 *
 * @param {Object[]} [advisorHistory] - Entries with `advisor` populated.
 * @returns {{ fullName: string, email: string } | null}
 */
const getCurrentAdvisor = (advisorHistory = []) => {
  const advisor = advisorHistory.find((entry) => !entry.endedAt)?.advisor;
  return advisor?.email
    ? { fullName: advisor.fullName, email: advisor.email }
    : null;
};

/**
 * Maps a lean user (advisorHistory.advisor populated) to the public shape.
 *
 * @param {Object} user - Lean user document.
 * @param {string} [scheduleStatus] - Derived schedule status (students only).
 * @param {{ groupNumber: number|null, tutorial: string|null }|null} [scheduleGroup] - The
 *   current schedule's group; when it has one it replaces the stored study group.
 * @returns {Object}
 */
const toUserProfile = (user, scheduleStatus, scheduleGroup = null) => {
  const profile = {
    id: String(user._id),
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
  };

  const student = user.studentProfile;
  if (!student) return profile;

  profile.studentProfile = {
    studentId: student.studentId,
    studentType: student.studentType,
    faculty: student.faculty,
    major: student.major,
    currentSemester: student.currentSemester,
    // The schedule's group, which follows tutorial assignments and swaps; the stored value only until there is one.
    studyGroup: resolveStudyGroup(scheduleGroup, student.studyGroup),
    gpa: student.gpa ?? null,
    academicStanding: student.academicStanding,
    scheduleStatus,
    loginStreak: effectiveLoginStreak(student),
  };

  if (student.studentType === StudentType.ADVISING) {
    profile.studentProfile.advisingReason = student.advisingReason;
    profile.studentProfile.assignedAdvisor = getCurrentAdvisor(
      student.advisorHistory,
    );
    if (student.consecutiveProbationSemesters !== undefined) {
      profile.studentProfile.consecutiveProbationSemesters =
        student.consecutiveProbationSemesters;
    }
  }

  return profile;
};

/**
 * Reads the user fresh from the database and returns the safe profile.
 *
 * @param {import("mongoose").Types.ObjectId|string} userId
 * @returns {Promise<Object>}
 * @throws {AppError} 401 when the user no longer exists.
 */
const getUserProfile = async (userId) => {
  const user = await User.findById(userId)
    .select("fullName email role isActive studentProfile")
    .populate({
      path: "studentProfile.advisorHistory.advisor",
      select: "fullName email",
    })
    .lean();

  if (!user) {
    throw new AppError("Authenticated user was not found.", 401, "INVALID_TOKEN");
  }

  if (!user.studentProfile) return toUserProfile(user);

  const { scheduleStatus, scheduleGroup } = await getCurrentScheduleInfo(
    user._id,
    user.studentProfile.studentType,
  );
  return toUserProfile(user, scheduleStatus, scheduleGroup);
};

module.exports = {
  NOT_ASSIGNED_STATUS,
  getUserProfile,
  toUserProfile,
  getScheduleStatus,
};
