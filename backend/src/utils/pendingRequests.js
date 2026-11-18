/**
 * @file pendingRequests.js
 * @description Helpers to fetch and summarize unresolved/pending student requests
 * for the advising directory and the Coordinator Pending-Work Dashboard (Req 122).
 */

const { ExtraHoursRequest, MandatoryRemovalRequest, Schedule, SlotChangeRequest } = require("../models");

const PENDING_REQUEST_TYPES = Object.freeze([
  "MANDATORY_REMOVAL",
  "EXTRA_HOURS",
  "SLOT_CHANGE",
  "GROUP_SWAP",
  "GRADUATION_PLAN",
  "EXIT_EXAM",
  "FINANCIAL_REVERSAL",
]);

/**
 * Returns a Map of studentId -> string[] for the advising students list (legacy compatibility).
 *
 * @param {string[]} studentIds
 * @param {{ _id: any }} [term]
 * @returns {Promise<Map<string, string[]>>}
 */
const getPendingRequestTypesByStudent = async (studentIds, term) => {
  const result = new Map();
  if (!term || !studentIds.length) return result;

  const [extraHours, removals, slotChanges] = await Promise.all([
    ExtraHoursRequest.find({
      student: { $in: studentIds },
      term: term._id,
      $or: [{ open: true }, { decision: "PENDING" }],
    })
      .select("student")
      .lean(),
    MandatoryRemovalRequest.find({
      student: { $in: studentIds },
      term: term._id,
      status: "PENDING",
    })
      .select("student")
      .lean(),
    SlotChangeRequest.find({
      student: { $in: studentIds },
      term: term._id,
      status: "PENDING",
    })
      .select("student")
      .lean(),
  ]);

  for (const req of extraHours) {
    const sId = String(req.student);
    const existing = result.get(sId) || [];
    if (!existing.includes("EXTRA_HOURS")) existing.push("EXTRA_HOURS");
    result.set(sId, existing);
  }

  for (const req of removals) {
    const sId = String(req.student);
    const existing = result.get(sId) || [];
    if (!existing.includes("MANDATORY_REMOVAL")) existing.push("MANDATORY_REMOVAL");
    result.set(sId, existing);
  }

  for (const req of slotChanges) {
    const sId = String(req.student);
    const existing = result.get(sId) || [];
    if (!existing.includes("SLOT_CHANGE")) existing.push("SLOT_CHANGE");
    result.set(sId, existing);
  }

  return result;
};

/**
 * Fetches detailed pending requests across student IDs for the Coordinator Pending-Work Dashboard (Req 122).
 *
 * @param {Array<string|import("mongoose").Types.ObjectId>} studentIds
 * @param {{ _id: any }} [term]
 * @returns {Promise<{
 *   studentRequestsMap: Map<string, Array<{ type: string, id: string, status: string, createdAt: Date }>>,
 *   byRequestType: Array<{ type: string, count: number, blockingParty: string, oldestCreatedAt: Date | null }>
 * }>}
 */
const getDetailedPendingRequests = async (studentIds, term) => {
  const studentRequestsMap = new Map();
  if (!term || !studentIds.length) {
    return {
      studentRequestsMap,
      byRequestType: PENDING_REQUEST_TYPES.map((type) => ({
        type,
        count: 0,
        blockingParty: getBlockingPartyForRequestType(type),
        oldestCreatedAt: null,
      })),
    };
  }

  const [extraHours, removals, slotChanges, openSwaps] = await Promise.all([
    ExtraHoursRequest.find({
      student: { $in: studentIds },
      term: term._id,
      $or: [{ open: true }, { decision: "PENDING" }],
    })
      .select("_id student decision createdAt")
      .sort({ createdAt: 1 })
      .lean(),
    MandatoryRemovalRequest.find({
      student: { $in: studentIds },
      term: term._id,
      status: "PENDING",
    })
      .select("_id student status createdAt")
      .sort({ createdAt: 1 })
      .lean(),
    SlotChangeRequest.find({
      student: { $in: studentIds },
      term: term._id,
      status: "PENDING",
    })
      .select("_id student status createdAt")
      .sort({ createdAt: 1 })
      .lean(),
    Schedule.find({
      student: { $in: studentIds },
      term: term._id,
      scheduleType: "STANDARD",
      workflowStatus: "SWAP_REQUEST_OPEN",
    })
      .select("_id student workflowStatus statusUpdatedAt createdAt")
      .sort({ createdAt: 1 })
      .lean(),
  ]);

  const recordRequest = (studentId, item) => {
    const sKey = String(studentId);
    if (!studentRequestsMap.has(sKey)) {
      studentRequestsMap.set(sKey, []);
    }
    studentRequestsMap.get(sKey).push(item);
  };

  for (const r of extraHours) {
    recordRequest(r.student, {
      type: "EXTRA_HOURS",
      id: String(r._id),
      status: r.decision || "PENDING",
      createdAt: r.createdAt,
    });
  }

  for (const r of removals) {
    recordRequest(r.student, {
      type: "MANDATORY_REMOVAL",
      id: String(r._id),
      status: r.status || "PENDING",
      createdAt: r.createdAt,
    });
  }

  for (const r of slotChanges) {
    recordRequest(r.student, {
      type: "SLOT_CHANGE",
      id: String(r._id),
      status: r.status || "PENDING",
      createdAt: r.createdAt,
    });
  }

  for (const r of openSwaps) {
    recordRequest(r.student, {
      type: "GROUP_SWAP",
      id: String(r._id),
      status: "OPEN",
      createdAt: r.statusUpdatedAt || r.createdAt,
    });
  }

  const oldestDate = (arr) => (arr.length ? arr[0].createdAt : null);

  const byRequestType = [
    {
      type: "MANDATORY_REMOVAL",
      count: removals.length,
      blockingParty: "COORDINATOR",
      oldestCreatedAt: oldestDate(removals),
    },
    {
      type: "EXTRA_HOURS",
      count: extraHours.length,
      blockingParty: "COORDINATOR",
      oldestCreatedAt: oldestDate(extraHours),
    },
    {
      type: "SLOT_CHANGE",
      count: slotChanges.length,
      blockingParty: "ADVISOR",
      oldestCreatedAt: oldestDate(slotChanges),
    },
    {
      type: "GROUP_SWAP",
      count: openSwaps.length,
      blockingParty: "STUDENT",
      oldestCreatedAt: oldestDate(openSwaps),
    },
    {
      type: "GRADUATION_PLAN",
      count: 0,
      blockingParty: "COORDINATOR",
      oldestCreatedAt: null,
    },
    {
      type: "EXIT_EXAM",
      count: 0,
      blockingParty: "COORDINATOR",
      oldestCreatedAt: null,
    },
    {
      type: "FINANCIAL_REVERSAL",
      count: 0,
      blockingParty: "COORDINATOR",
      oldestCreatedAt: null,
    },
  ];

  return { studentRequestsMap, byRequestType };
};

const getBlockingPartyForRequestType = (type) => {
  switch (type) {
    case "SLOT_CHANGE":
      return "ADVISOR";
    case "GROUP_SWAP":
      return "STUDENT";
    default:
      return "COORDINATOR";
  }
};

module.exports = {
  PENDING_REQUEST_TYPES,
  getPendingRequestTypesByStudent,
  getDetailedPendingRequests,
};
