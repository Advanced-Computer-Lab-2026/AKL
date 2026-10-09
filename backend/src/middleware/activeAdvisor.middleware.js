/**
 * @file activeAdvisor.middleware.js
 * @description Lets only advisors who are currently ACTIVE in the advising system through.
 * Use after authenticate and requireRole(Role.ADVISOR).
 */

const { User } = require("../models");
const { AdvisingStatus } = require("../models/enums");
const AppError = require("../utils/AppError");

/**
 * Rejects an advisor whose advisorProfile.advisingStatus isn't ACTIVE (for
 * example an advisor removed from the advising system, Req 13) with 403.
 *
 * @type {import("express").RequestHandler}
 */
const requireActiveAdvisor = async (req, res, next) => {
  try {
    const advisor = await User.findById(req.user._id)
      .select("advisorProfile.advisingStatus")
      .lean();

    if (advisor?.advisorProfile?.advisingStatus !== AdvisingStatus.ACTIVE) {
      return next(
        new AppError(
          "You are not an active advisor in the advising system.",
          403,
          "ADVISOR_NOT_ACTIVE",
        ),
      );
    }

    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = requireActiveAdvisor;
