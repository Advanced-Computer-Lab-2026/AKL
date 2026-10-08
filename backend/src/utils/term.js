/**
 * @file term.js
 * @description Resolves the academic term the schedule features operate on.
 */

const { AcademicTerm } = require("../models");
const AppError = require("./AppError");

/**
 * The latest term that has already started (the one in progress, or the last one between terms).
 *
 * @returns {Promise<import("mongoose").Document>}
 * @throws {AppError} 404 NO_ACTIVE_TERM when no term has started yet.
 */
const getCurrentTerm = async () => {
  const term = await AcademicTerm.findOne({ termStart: { $lte: new Date() } }).sort({ termStart: -1 });
  if (!term) throw new AppError("No academic term is currently active.", 404, "NO_ACTIVE_TERM");
  return term;
};

module.exports = { getCurrentTerm };
