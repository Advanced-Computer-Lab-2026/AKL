/**
 * @file assistantConfirmation.js
 * @description Plain-language descriptions of the changes No'ta asks the user
 * to confirm before he makes them ("Approve Dina Khalil's extra-hours request").
 */

const mongoose = require("mongoose");
const models = require("../models");

const REQUEST_LABELS = {
  SLOT_CHANGE: "slot-change request",
  EXTRA_HOURS: "extra-hours request",
  EXIT_EXAM: "exit-exam request",
  MANDATORY_REMOVAL: "course-removal request",
  GRADUATION_PLAN: "graduation plan",
};

const REQUEST_MODELS = {
  SLOT_CHANGE: "SlotChangeRequest",
  EXTRA_HOURS: "ExtraHoursRequest",
  EXIT_EXAM: "ExitExamRequest",
  MANDATORY_REMOVAL: "MandatoryRemovalRequest",
  GRADUATION_PLAN: "GraduationPlan",
};

const ROLE_PLURALS = {
  STUDENT: "students",
  ADVISOR: "advisors",
  COORDINATOR: "coordinators",
  ADMINISTRATOR: "administrators",
};

const STANDING_LABELS = {
  PROBATION: "probation",
  GOOD_ACADEMIC_STANDING: "good standing",
};

const RECORD_CHANGES = {
  create: "add a new",
  updateOne: "change one",
  updateMany: "change several",
  deleteOne: "delete one",
  deleteMany: "delete several",
};

const MAX_DETAIL = 160;

const clip = (text) => {
  const value = String(text ?? "").trim();
  return value.length > MAX_DETAIL ? `${value.slice(0, MAX_DETAIL - 1)}…` : value;
};

const possessive = (name) => (name.endsWith("s") ? `${name}'` : `${name}'s`);

/** The student's name on a request, when the request can be found. */
async function studentNameOnRequest(requestType, requestId) {
  const model = models[REQUEST_MODELS[requestType]];
  if (!model || !requestId || !mongoose.isValidObjectId(requestId)) return null;
  const doc = await model.findById(requestId).populate("student", "fullName").lean();
  return doc?.student?.fullName ?? null;
}

async function describeRequestAction(args) {
  const { requestType, action, requestId, studentIdentifier, amountEgp, note } = args;
  const who =
    (await studentNameOnRequest(requestType, requestId).catch(() => null)) ||
    (studentIdentifier ? clip(studentIdentifier) : null);
  const noteText = note ? ` with the note "${clip(note)}"` : "";

  if (requestType === "WALLET_ADJUSTMENT") {
    const amount = Number(amountEgp);
    const debit = action === "DEBIT_WALLET";
    const target = who ? `${possessive(who)} wallet` : "the student's wallet";
    return {
      title: debit ? "Debit wallet" : "Credit wallet",
      description: debit
        ? `take ${amount} EGP from ${target}`
        : `add ${amount} EGP to ${target}`,
      done: debit ? `Took ${amount} EGP from ${target}` : `Added ${amount} EGP to ${target}`,
      confirmLabel: debit ? "Debit wallet" : "Credit wallet",
      destructive: debit,
    };
  }

  if (requestType === "EXTRA_HOURS_REVERSAL" || action === "REVERSE_OR_REFUND") {
    const target = who ? `${possessive(who)} extra-hours payment` : "this extra-hours payment";
    return {
      title: "Reverse extra-hours payment",
      description: `reverse ${target} and refund it${noteText}`,
      done: `Reversed ${target} and refunded it`,
      confirmLabel: "Refund",
      destructive: true,
    };
  }

  const label = REQUEST_LABELS[requestType] ?? "request";
  const verb = { APPROVE: "approve", REJECT: "reject", CANCEL: "cancel" }[action] ?? "update";
  const past = { approve: "Approved", reject: "Rejected", cancel: "Cancelled", update: "Updated" }[verb];
  const target = who
    ? `${possessive(who)} ${requestId ? "" : "latest "}${label}`
    : `this ${label}`;
  return {
    title: `${verb[0].toUpperCase()}${verb.slice(1)} ${label}`,
    description: `${verb} ${target}${noteText}`,
    done: `${past} ${target}`,
    confirmLabel: verb === "approve" ? "Approve" : verb === "reject" ? "Reject" : "Confirm",
    destructive: verb !== "approve",
  };
}

function describeAccountChange(args) {
  const who = clip(args.identifier) || "this user";
  const changes = [];
  if (args.isActive === false) changes.push("deactivate the account");
  if (args.isActive === true) changes.push("reactivate the account");
  if (typeof args.gpa === "number") changes.push(`set the GPA to ${args.gpa}`);
  if (args.academicStanding) {
    changes.push(`set the standing to ${STANDING_LABELS[args.academicStanding] ?? args.academicStanding}`);
  }
  if (typeof args.currentSemester === "number") {
    changes.push(`move them to semester ${args.currentSemester}`);
  }
  if (args.studyGroup) changes.push(`move them to group ${clip(args.studyGroup)}`);
  if (args.studentType) changes.push(`make them ${args.studentType.toLowerCase()} track`);
  if (args.assignAdvisorIdentifier) {
    changes.push(`assign ${clip(args.assignAdvisorIdentifier)} as their advisor`);
  }
  const list =
    changes.length > 1
      ? `${changes.slice(0, -1).join(", ")} and ${changes.at(-1)}`
      : (changes[0] ?? "update the account");
  return {
    title: `Change ${possessive(who)} account`,
    description: `${list} for ${who}`,
    done: `Updated ${possessive(who)} account`,
    confirmLabel: "Update account",
    destructive: args.isActive === false,
  };
}

function describeRecordChange(args) {
  const change = RECORD_CHANGES[args.operation] ?? "change";
  const isDelete = String(args.operation).startsWith("delete");
  const detail = args.dataJson && !isDelete ? ` (${clip(args.dataJson)})` : "";
  return {
    title: isDelete ? "Delete records" : "Change records",
    description: `${change} ${clip(args.collection) || "Jadwal"} record${
      String(args.operation).endsWith("Many") ? "s" : ""
    } directly${detail}`,
    confirmLabel: isDelete ? "Delete" : "Apply change",
    done: isDelete ? "Deleted those records" : "Made that change",
    destructive: true,
  };
}

function describeNotification(args) {
  const to = args.recipientIdentifier
    ? clip(args.recipientIdentifier)
    : `all active ${ROLE_PLURALS[args.recipientRole] ?? "users"}`;
  return {
    title: "Send notification",
    description: `send "${clip(args.title)}" to ${to}`,
    done: `Sent "${clip(args.title)}" to ${to}`,
    confirmLabel: "Send",
    destructive: false,
  };
}

/**
 * What a write tool call would do, for the confirm prompt.
 *
 * @param {string} toolName
 * @param {Object} args - The tool call's arguments.
 * @returns {Promise<{title: string, description: string, done: string, confirmLabel: string, destructive: boolean}>}
 */
async function describeWriteAction(toolName, args = {}) {
  switch (toolName) {
    case "manage_academic_or_financial_request":
      return describeRequestAction(args);
    case "manage_user_account":
      return describeAccountChange(args);
    case "mutate_database":
      return describeRecordChange(args);
    case "send_user_notification":
      return describeNotification(args);
    default:
      return {
        title: "Confirm action",
        description: "make a change",
        done: "Made that change",
        confirmLabel: "Confirm",
        destructive: true,
      };
  }
}

/** No'ta's message asking the user to confirm. */
const askToConfirm = (description) =>
  `Before I do this, please confirm: I'm about to ${description}.`;

module.exports = { askToConfirm, describeWriteAction };
