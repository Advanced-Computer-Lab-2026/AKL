/**
 * @file messaging.js
 * @description Pure rules for messaging: whether someone can still send in a chat and what the
 * chat list shows. No database access, so they are easy to test.
 */

/** A session's group chat stays open this long after the session ends. */
const SESSION_CHAT_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The member entry for `userId`; people with no entry are ACTIVE with nothing read. */
const memberOf = (conversation, userId) =>
  (conversation.members ?? []).find((m) => String(m.user) === String(userId)) ?? {
    user: userId,
    state: "ACTIVE",
  };

/**
 * Why `userId` can't send in the chat right now, or null when they can.
 * `context` is what the chat depends on:
 *   DIRECT: { advisorIsCurrent } - the advisor is still the student's current, ACTIVE advisor
 *   PEER_SESSION: { session: { status, endsAt } }
 */
const closedReason = (conversation, userId, context, now = new Date()) => {
  const { state } = memberOf(conversation, userId);
  if (state !== "ACTIVE") return "LEFT";

  if (conversation.type === "DIRECT") {
    return context.advisorIsCurrent ? null : "ADVISOR_CHANGED";
  }

  const { status, endsAt } = context.session;
  if (status === "CANCELLED") return "SESSION_CANCELLED";
  const closesAt = new Date(endsAt).getTime() + SESSION_CHAT_DAYS * DAY_MS;
  return now.getTime() >= closesAt ? "SESSION_CHAT_CLOSED" : null;
};

const CLOSED_MESSAGES = {
  LEFT: "You left this chat, so you can't send messages in it.",
  ADVISOR_CHANGED: "This chat is closed because the student has a different advisor now.",
  SESSION_CANCELLED: "This session was cancelled, so its chat is closed.",
  SESSION_CHAT_CLOSED: "This session ended more than a week ago, so its chat is closed.",
};

/** The one-line text shown in the chat list for a message. */
const previewOf = (body) => (body.length > 120 ? `${body.slice(0, 117)}...` : body);

module.exports = { SESSION_CHAT_DAYS, memberOf, closedReason, CLOSED_MESSAGES, previewOf };
