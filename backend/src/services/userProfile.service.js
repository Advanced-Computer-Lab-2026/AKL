/**
 * @file userProfile.service.js
 * @description Builds the safe user profile returned by the auth endpoints.
 * Fields are whitelisted, so passwordHash, OTP data and audit refs can never leak.
 */

const { AcademicTerm, Schedule, User } = require("../models");
const {
  AdvisingWorkflowStatus,
  NormalWorkflowStatus,
  StudentType,
} = require("../models/enums");
const AppError = require("../utils/AppError");

/**
 * Schedule status for the current term. Derived, never stored on the user:
 * the current-term schedule's workflowStatus, or the starting status for the
 * student's track when no schedule exists yet.
 *
 * @param {import("mongoose").Types.ObjectId|string} userId
 * @param {string} studentType - StudentType value.
 * @returns {Promise<string>}
 */
const getScheduleStatus = async (userId, studentType) => {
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
        .select("workflowStatus")
        .lean()
    : null;

  if (schedule?.workflowStatus) return schedule.workflowStatus;

  return studentType === StudentType.ADVISING
    ? AdvisingWorkflowStatus.NOT_STARTED
    : NormalWorkflowStatus.SCHEDULE_ASSIGNED;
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
 * @returns {Object}
 */
const toUserProfile = (user, scheduleStatus) => {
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
    studyGroup: student.studyGroup,
    gpa: student.gpa ?? null,
    academicStanding: student.academicStanding,
    scheduleStatus,
  };

  if (student.studentType === StudentType.ADVISING) {
    profile.studentProfile.advisingReason = student.advisingReason;
    profile.studentProfile.assignedAdvisor = getCurrentAdvisor(
      student.advisorHistory,
    );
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

  const scheduleStatus = user.studentProfile
    ? await getScheduleStatus(user._id, user.studentProfile.studentType)
    : undefined;

  return toUserProfile(user, scheduleStatus);
};

module.exports = { getUserProfile, toUserProfile, getScheduleStatus };
