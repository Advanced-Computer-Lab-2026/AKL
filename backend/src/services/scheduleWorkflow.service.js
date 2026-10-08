/**
 * @file scheduleWorkflow.service.js
 * @description The one way to change a schedule's workflow status.
 */

const {
  AdvisingWorkflowStatus,
  NormalWorkflowStatus,
  ScheduleType,
} = require("../models/enums");
const AppError = require("../utils/AppError");

const STATUSES_BY_TYPE = Object.freeze({
  [ScheduleType.ADVISING]: Object.values(AdvisingWorkflowStatus),
  [ScheduleType.STANDARD]: Object.values(NormalWorkflowStatus),
});

/**
 * Changes a schedule's workflowStatus and saves it through document.save(),
 * so the Schedule model's hook updates statusUpdatedAt and the derived
 * blocking step changes with it. Never change workflowStatus with
 * updateOne/findOneAndUpdate: those skip the hook.
 *
 * @param {import("mongoose").Document} schedule - A Schedule document (not a lean object).
 * @param {string} newStatus - A status valid for the schedule's scheduleType.
 * @param {{ _id: import("mongoose").Types.ObjectId|string }} actor - The user making the change.
 * @returns {Promise<import("mongoose").Document>} The saved schedule.
 * @throws {AppError} 400 if the status doesn't belong to the schedule's type.
 */
const changeWorkflowStatus = async (schedule, newStatus, actor) => {
  if (typeof schedule?.save !== "function") {
    throw new Error(
      "changeWorkflowStatus needs a Schedule document, not a lean object, so the save hook runs.",
    );
  }

  const allowed = STATUSES_BY_TYPE[schedule.scheduleType] ?? [];
  if (!allowed.includes(newStatus)) {
    throw new AppError(
      `"${newStatus}" is not a valid status for a ${schedule.scheduleType} schedule.`,
      400,
      "INVALID_WORKFLOW_STATUS",
    );
  }

  schedule.workflowStatus = newStatus;
  if (actor?._id) schedule.updatedBy = actor._id;
  return schedule.save();
};

module.exports = { changeWorkflowStatus };
