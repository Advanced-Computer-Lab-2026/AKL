/**
 * @file term.service.js
 * @description Resolves the academic term that is in progress right now.
 */

const { AcademicTerm } = require("../models");

/**
 * The current term is the most recently started term whose dates contain `now`.
 *
 * @param {Date} [now] - Defaults to the current time.
 * @returns {Promise<{ _id: import("mongoose").Types.ObjectId, academicYear: string, season: string } | null>}
 */
const getCurrentTerm = async (now = new Date()) =>
  AcademicTerm.findOne({
    termStart: { $lte: now },
    termEnd: { $gte: now },
  })
    .sort({ termStart: -1 })
    .select("academicYear season")
    .lean();

/**
 * The term in progress with the dates a student's dashboard counts down to.
 *
 * @param {Date} [now] - Defaults to the current time.
 * @returns {Promise<Object | null>}
 */
const getCurrentTermDates = async (now = new Date()) =>
  AcademicTerm.findOne({
    termStart: { $lte: now },
    termEnd: { $gte: now },
  })
    .sort({ termStart: -1 })
    .select("-_id academicYear season teachingStart teachingEnd advisingDeadline swapDeadline")
    .lean();

module.exports = { getCurrentTerm, getCurrentTermDates };
