/**
 * @file workflowStatus.js
 * @description Req 59: the schedule status is calculated, never chosen by hand. The stored status
 * follows the draft and the processing actions (draft, ready, processed, reopened); this refines a
 * draft that is still being built with what is waiting on it: a pending extra-hours approval, the
 * student's payment choice, or a deferred charge. Stored statuses stay what the edit rules check;
 * only what staff are shown is calculated. The same rule exists as plain JS and as an aggregation
 * expression, so lists that page in the database agree with the ones that don't.
 */

const { AdvisingWorkflowStatus: Status, ExtraHoursDecision: Decision, SettlementStatus } = require("../models/enums");

/** Only an unreleased draft is refined: once released, the stored status already says where it is. */
const REFINABLE_STATUSES = Object.freeze([Status.DRAFT, Status.REOPENED]);

/** The student has been approved but hasn't settled yet (or a gateway payment is still running). */
const UNSETTLED = Object.freeze([SettlementStatus.AWAITING_PAYMENT_CHOICE, SettlementStatus.PROCESSING]);

const isPendingApproval = (request) => request.open === true && request.decision === Decision.PENDING;
const isAwaitingPayment = (request) =>
  request.open === true && request.decision === Decision.APPROVED && UNSETTLED.includes(request.settlementStatus);
const isDeferred = (request) =>
  request.decision === Decision.APPROVED && request.settlementStatus === SettlementStatus.DEFERRED;

/**
 * @param {string} stored - The schedule's stored workflow status.
 * @param {{ open?: boolean, decision: string, settlementStatus?: string }[]} [requests] - Its open
 *   extra-hours requests and the ones whose charge was deferred.
 * @returns {string} The status to show.
 */
const calculateWorkflowStatus = (stored, requests = []) => {
  if (!REFINABLE_STATUSES.includes(stored)) return stored;
  if (requests.some(isPendingApproval)) return Status.PENDING_APPROVAL;
  if (requests.some(isAwaitingPayment)) return Status.AWAITING_PAYMENT_CHOICE;
  if (requests.some(isDeferred)) return Status.DEFERRED_TO_NEXT_INSTALLMENT;
  return stored;
};

/** The extra-hours requests that can change the shown status, for a `$lookup` of schedules. */
const REQUESTS_LOOKUP = Object.freeze({
  $lookup: {
    from: "extraHoursRequests",
    localField: "_id",
    foreignField: "schedule",
    pipeline: [
      { $match: { $or: [{ open: true }, { settlementStatus: SettlementStatus.DEFERRED }] } },
      { $project: { decision: 1, settlementStatus: 1, open: 1, updatedAt: 1 } },
    ],
    as: "requests",
  },
});

const anyRequest = (condition) => ({
  $anyElementTrue: [{ $map: { input: "$requests", as: "request", in: condition } }],
});

/**
 * The same rule as `calculateWorkflowStatus`, for an aggregation over schedules that carry the
 * `requests` from REQUESTS_LOOKUP and their stored `workflowStatus`.
 */
const calculatedStatusExpression = () => ({
  $cond: [
    { $in: ["$workflowStatus", [...REFINABLE_STATUSES]] },
    {
      $switch: {
        branches: [
          {
            case: anyRequest({
              $and: [{ $eq: ["$$request.open", true] }, { $eq: ["$$request.decision", Decision.PENDING] }],
            }),
            then: Status.PENDING_APPROVAL,
          },
          {
            case: anyRequest({
              $and: [
                { $eq: ["$$request.open", true] },
                { $eq: ["$$request.decision", Decision.APPROVED] },
                { $in: ["$$request.settlementStatus", [...UNSETTLED]] },
              ],
            }),
            then: Status.AWAITING_PAYMENT_CHOICE,
          },
          {
            case: anyRequest({
              $and: [
                { $eq: ["$$request.decision", Decision.APPROVED] },
                { $eq: ["$$request.settlementStatus", SettlementStatus.DEFERRED] },
              ],
            }),
            then: Status.DEFERRED_TO_NEXT_INSTALLMENT,
          },
        ],
        default: "$workflowStatus",
      },
    },
    "$workflowStatus",
  ],
});

module.exports = {
  REFINABLE_STATUSES,
  REQUESTS_LOOKUP,
  calculateWorkflowStatus,
  calculatedStatusExpression,
};
