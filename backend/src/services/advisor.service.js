/**
 * @file advisor.service.js
 * @description Business logic for managing advisors in the advising system.
 */

const { User, ActivityLog } = require("../models");
const { Role, AdvisingStatus } = require("../models/enums");
const { sendMail } = require("./email.service");
const AppError = require("../utils/AppError");

/**
 * Activates a user as an advisor in the advising system.
 *
 * @param {string} email - The advisor's GUC email.
 * @param {import("mongoose").Types.ObjectId} coordinatorId - The coordinator performing the action.
 * @returns {Promise<{ fullName: string }>}
 * @throws {AppError} 404 if user not found or not an advisor.
 */
const addAdvisor = async (email, coordinatorId) => {
  const user = await User.findOne({ email, role: Role.ADVISOR });

  if (!user) {
    throw new AppError("No advisor found with the provided email.", 404, "ADVISOR_NOT_FOUND");
  }

  const now = new Date();
  user.advisorProfile = {
    advisingStatus: AdvisingStatus.ACTIVE,
    addedAt: now,
    addedBy: coordinatorId,
  };

  await user.save();

  // Log the action
  await ActivityLog.create({
    actor: coordinatorId,
    actorSnapshot: {
      fullName: "Coordinator", // In a real app, we'd pass the coordinator's full name
      email: "coordinator@guc.edu.eg",
      role: Role.COORDINATOR,
    },
    action: "ADVISOR_ADDED",
    entityType: "User",
    entityId: user._id,
    details: { email: user.email },
  });

  // Send notification email (Req 13)
  await sendMail({
    user: user,
    subject: "Added to Advising System",
    text: `Dear ${user.fullName}, you have been added as an advisor to the advising system.`,
    template: "ADVISOR_ADDED",
  });

  return { fullName: user.fullName };
};

/**
 * Removes a user from the advising system.
 *
 * @param {string} email - The advisor's GUC email.
 * @param {import("mongoose").Types.ObjectId} coordinatorId - The coordinator performing the action.
 * @returns {Promise<void>}
 * @throws {AppError} 404 if user not found or not an advisor.
 */
const removeAdvisor = async (email, coordinatorId) => {
  const user = await User.findOne({ email, role: Role.ADVISOR });

  if (!user || !user.advisorProfile) {
    throw new AppError("Advisor not found in the advising system.", 404, "ADVISOR_NOT_FOUND");
  }

  const now = new Date();
  user.advisorProfile.advisingStatus = AdvisingStatus.REMOVED;
  user.advisorProfile.removedAt = now;
  user.advisorProfile.removedBy = coordinatorId;

  await user.save();

  // Log the action (Req 12: history is preserved because we don't delete the user or activity logs)
  await ActivityLog.create({
    actor: coordinatorId,
    actorSnapshot: {
      fullName: "Coordinator",
      email: "coordinator@guc.edu.eg",
      role: Role.COORDINATOR,
    },
    action: "ADVISOR_REMOVED",
    entityType: "User",
    entityId: user._id,
    details: { email: user.email },
  });

  // Send notification email (Req 13)
  await sendMail({
    user: user,
    subject: "Removed from Advising System",
    text: `Dear ${user.fullName}, you have been removed from the advising system.`,
    template: "ADVISOR_REMOVED",
  });
};

module.exports = {
  addAdvisor,
  removeAdvisor,
};
