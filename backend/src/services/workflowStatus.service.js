/**
 * @file workflowStatus.service.js
 * @description Loads what is needed to show advising schedules' calculated status (Req 59,
 * utils/workflowStatus.js): their open and deferred extra-hours requests, in one query for any
 * number of schedules.
 */

const { ExtraHoursRequest } = require("../models");
const {
  ExtraHoursDecision,
  ScheduleType,
  SettlementStatus,
} = require("../models/enums");
const { REFINABLE_STATUSES, calculateWorkflowStatus } = require("../utils/workflowStatus");

/**
 * @param {{ _id: any, scheduleType?: string, workflowStatus: string, statusUpdatedAt?: Date }[]} schedules
 * @returns {Promise<Map<string, { workflowStatus: string, statusUpdatedAt?: Date }>>} By schedule id: the
 *   status to show and when it last changed. A status that follows a request changed when the
 *   request last did.
 */
const calculateWorkflowStatuses = async (schedules) => {
  const result = new Map(
    schedules.map((schedule) => [
      String(schedule._id),
      { workflowStatus: schedule.workflowStatus, statusUpdatedAt: schedule.statusUpdatedAt },
    ]),
  );
  const refinable = schedules.filter(
    (schedule) =>
      REFINABLE_STATUSES.includes(schedule.workflowStatus) &&
      (!schedule.scheduleType || schedule.scheduleType === ScheduleType.ADVISING),
  );
  if (refinable.length === 0) return result;

  const requests = await ExtraHoursRequest.find({
    schedule: { $in: refinable.map((schedule) => schedule._id) },
    $or: [
      { open: true },
      {
        decision: ExtraHoursDecision.APPROVED,
        settlementStatus: SettlementStatus.DEFERRED,
      },
    ],
  })
    .select("schedule decision settlementStatus open updatedAt")
    .lean();
  const bySchedule = new Map();
  for (const request of requests) {
    const key = String(request.schedule);
    bySchedule.set(key, [...(bySchedule.get(key) ?? []), request]);
  }

  for (const schedule of refinable) {
    const own = bySchedule.get(String(schedule._id)) ?? [];
    const workflowStatus = calculateWorkflowStatus(schedule.workflowStatus, own);
    if (workflowStatus === schedule.workflowStatus) continue;
    const latest = own.reduce((max, request) => (request.updatedAt > max ? request.updatedAt : max), schedule.statusUpdatedAt);
    result.set(String(schedule._id), { workflowStatus, statusUpdatedAt: latest });
  }
  return result;
};

module.exports = { calculateWorkflowStatuses };
