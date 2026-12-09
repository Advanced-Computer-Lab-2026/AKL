/**
 * @file messaging.service.js
 * @description Chats between a student and their advisor, and the group chat of each peer
 * tutoring session (SchemaPlan.md section 10). Everyone else is turned away: who can see a chat is
 * worked out from the advisor link and the session's tutor and attendees every time, never stored.
 */

const {
  Conversation,
  Message,
  PeerTutoringSession,
  User,
} = require("../models");
const { AdvisingStatus, Role } = require("../models/enums");
const AppError = require("../utils/AppError");
const { requireObjectId, sameId } = require("../utils/peerTutoring");
const {
  CLOSED_MESSAGES,
  SESSION_CHAT_DAYS,
  closedReason,
  memberOf,
  previewOf,
} = require("../utils/messaging");
const { emitToUsers } = require("../utils/socketHub");

const PAGE_SIZE = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const notFound = () => new AppError("Chat not found.", 404, "CHAT_NOT_FOUND");

/** The id of the student's current advisor, or null. */
const currentAdvisorId = (student) => {
  const open = (student?.studentProfile?.advisorHistory ?? []).find((h) => !h.endedAt);
  return open ? String(open.advisor) : null;
};

/** Everyone who is in the chat right now. */
const participantIds = (conversation, session) =>
  conversation.type === "DIRECT"
    ? [String(conversation.student), String(conversation.advisor)]
    : [String(session.tutor), ...session.attendees.map((a) => String(a.student))];

/** Finds the chat matching `filter`, creating it with `doc` if it isn't there yet. */
const ensureConversation = async (filter, doc) => {
  const existing = await Conversation.findOne(filter);
  if (existing) return existing;
  try {
    return await Conversation.create(doc);
  } catch (error) {
    if (error.code === 11000) return Conversation.findOne(filter);
    throw error;
  }
};

/** True when `advisorId` is an ACTIVE advisor who can chat. */
const isActiveAdvisor = async (advisorId) => {
  const advisor = await User.findOne({
    _id: advisorId,
    role: Role.ADVISOR,
    isActive: true,
    "advisorProfile.advisingStatus": AdvisingStatus.ACTIVE,
  })
    .select("_id")
    .lean();
  return Boolean(advisor);
};

/**
 * The chat with its session if it has one, once `user` has proven they belong to it.
 * Anyone else, and anyone who deleted the chat, gets the same 404 as a chat that doesn't exist.
 */
const loadChat = async (user, conversationId) => {
  const id = requireObjectId(conversationId, "Chat", "INVALID_CHAT_ID");
  const conversation = await Conversation.findById(id);
  if (!conversation) throw notFound();

  let session = null;
  let belongs;
  if (conversation.type === "DIRECT") {
    belongs = sameId(conversation.student, user._id) || sameId(conversation.advisor, user._id);
  } else {
    session = await PeerTutoringSession.findById(conversation.session)
      .select("title tutor attendees status endsAt")
      .lean();
    belongs = Boolean(session) && participantIds(conversation, session).includes(String(user._id));
  }

  if (!belongs || memberOf(conversation, user._id).state === "DELETED") throw notFound();
  return { conversation, session };
};

/** What decides whether the chat still takes messages (see closedReason). */
const closingContext = async (conversation, session) => {
  if (conversation.type === "PEER_SESSION") return { session };
  const student = await User.findById(conversation.student)
    .select("studentProfile.advisorHistory")
    .lean();
  const advisorIsCurrent =
    currentAdvisorId(student) === String(conversation.advisor) &&
    (await isActiveAdvisor(conversation.advisor));
  return { advisorIsCurrent };
};

const toMessage = (message, senderName) => ({
  id: String(message._id),
  conversationId: String(message.conversation),
  senderId: String(message.sender),
  senderName: senderName ?? "Unknown",
  body: message.body,
  createdAt: message.createdAt,
});

/** One line of the chat list for `user`. */
const toRow = async (user, conversation, session, context) => {
  const member = memberOf(conversation, user._id);
  const reason = closedReason(conversation, user._id, context);

  let title;
  let subtitle;
  if (conversation.type === "DIRECT") {
    const iAmStudent = sameId(conversation.student, user._id);
    const other = await User.findById(iAmStudent ? conversation.advisor : conversation.student)
      .select("fullName")
      .lean();
    title = other?.fullName ?? "Unknown";
    subtitle = iAmStudent ? "Your advisor" : "Advising student";
  } else {
    title = session.title;
    subtitle = "Peer tutoring session";
  }

  const unread =
    member.state === "ACTIVE"
      ? await Message.countDocuments({
          conversation: conversation._id,
          sender: { $ne: user._id },
          ...(member.lastReadAt ? { createdAt: { $gt: member.lastReadAt } } : {}),
        })
      : 0;

  return {
    id: String(conversation._id),
    type: conversation.type,
    title,
    subtitle,
    sessionId: session ? String(conversation.session) : null,
    lastMessageAt: conversation.lastMessageAt ?? null,
    lastMessagePreview: conversation.lastMessagePreview ?? null,
    unread,
    state: member.state,
    canPost: reason === null,
    closedMessage: reason ? CLOSED_MESSAGES[reason] : null,
  };
};

const rowFor = async (user, conversation) => {
  const { session } = await loadChat(user, conversation._id);
  const context = await closingContext(conversation, session);
  return toRow(user, conversation, session, context);
};

/** Sets this user's own state in the chat, adding their entry the first time. */
const setMember = async (conversationId, userId, changes) => {
  const set = Object.fromEntries(Object.entries(changes).map(([k, v]) => [`members.$.${k}`, v]));
  const updated = await Conversation.updateOne(
    { _id: conversationId, "members.user": userId },
    { $set: set },
  );
  if (updated.matchedCount === 0) {
    await Conversation.updateOne(
      { _id: conversationId },
      {
        $push: {
          members: { user: userId, state: "ACTIVE", stateChangedAt: new Date(), ...changes },
        },
      },
    );
  }
};

/** Makes sure the student's advisor chat and their live session chats exist, then lists them. */
const ensureStudentChats = async (user) => {
  const advisorId = currentAdvisorId(user);
  if (advisorId && (await isActiveAdvisor(advisorId))) {
    await ensureConversation(
      { type: "DIRECT", student: user._id, advisor: advisorId },
      { type: "DIRECT", student: user._id, advisor: advisorId },
    );
  }

  const sessions = await PeerTutoringSession.find({
    $or: [{ tutor: user._id }, { "attendees.student": user._id }],
    status: "SCHEDULED",
    endsAt: { $gt: new Date(Date.now() - SESSION_CHAT_DAYS * DAY_MS) },
  })
    .select("_id")
    .lean();
  for (const { _id } of sessions) {
    await ensureConversation(
      { type: "PEER_SESSION", session: _id },
      { type: "PEER_SESSION", session: _id },
    );
  }
};

/** All of the user's chats, most recent first. */
const listConversations = async (user) => {
  if (user.role === Role.STUDENT) await ensureStudentChats(user);

  const sessions = await PeerTutoringSession.find({
    $or: [{ tutor: user._id }, { "attendees.student": user._id }],
  })
    .select("_id")
    .lean();
  const conversations = await Conversation.find({
    $or: [
      { type: "DIRECT", $or: [{ student: user._id }, { advisor: user._id }] },
      { type: "PEER_SESSION", session: { $in: sessions.map((s) => s._id) } },
    ],
  })
    .sort({ lastMessageAt: -1, createdAt: -1 })
    .lean();

  const rows = [];
  for (const conversation of conversations) {
    if (memberOf(conversation, user._id).state === "DELETED") continue;
    const { session } = await loadChat(user, conversation._id);
    const context = await closingContext(conversation, session);
    rows.push(await toRow(user, conversation, session, context));
  }
  return rows;
};

/** Opens (creating if needed) the chat between a student and their current advisor. */
const openAdvisingChat = async (user, { studentId } = {}) => {
  let student;
  let advisorId;
  if (user.role === Role.STUDENT) {
    student = user._id;
    advisorId = currentAdvisorId(user);
  } else {
    student = requireObjectId(studentId, "Student", "INVALID_STUDENT_ID");
    advisorId = String(user._id);
    const mine = await User.findOne({
      _id: student,
      role: Role.STUDENT,
      "studentProfile.advisorHistory": { $elemMatch: { advisor: user._id, endedAt: null } },
    })
      .select("_id")
      .lean();
    if (!mine) {
      throw new AppError("That student isn't one of your advising students.", 403, "NOT_YOUR_STUDENT");
    }
  }

  if (!advisorId || !(await isActiveAdvisor(advisorId))) {
    throw new AppError("You don't have an advisor to message yet.", 404, "NO_ADVISOR");
  }

  const filter = { type: "DIRECT", student, advisor: advisorId };
  const conversation = await ensureConversation(filter, filter);
  return rowFor(user, conversation);
};

/** Opens (creating if needed) the group chat of a session the user runs or joined. */
const openSessionChat = async (user, sessionId) => {
  const id = requireObjectId(sessionId, "Session", "INVALID_SESSION_ID");
  const session = await PeerTutoringSession.findById(id).select("tutor attendees").lean();
  const inSession =
    session &&
    (sameId(session.tutor, user._id) || session.attendees.some((a) => sameId(a.student, user._id)));
  if (!inSession) {
    throw new AppError("Chat not found.", 404, "CHAT_NOT_FOUND");
  }

  const filter = { type: "PEER_SESSION", session: id };
  const conversation = await ensureConversation(filter, filter);
  return rowFor(user, conversation);
};

/** The chat's messages, oldest first, 30 at a time (`before` is the oldest one already loaded). */
const listMessages = async (user, conversationId, { before } = {}) => {
  const { conversation } = await loadChat(user, conversationId);
  const member = memberOf(conversation, user._id);

  const createdAt = {};
  if (before) createdAt.$lt = new Date(before);
  if (member.state === "LEFT") createdAt.$lte = member.stateChangedAt;

  const found = await Message.find({
    conversation: conversation._id,
    ...(Object.keys(createdAt).length ? { createdAt } : {}),
  })
    .sort({ createdAt: -1 })
    .limit(PAGE_SIZE + 1)
    .lean();

  const hasMore = found.length > PAGE_SIZE;
  const page = found.slice(0, PAGE_SIZE).reverse();
  const senders = await User.find({ _id: { $in: [...new Set(page.map((m) => String(m.sender)))] } })
    .select("fullName")
    .lean();
  const names = new Map(senders.map((s) => [String(s._id), s.fullName]));

  return { messages: page.map((m) => toMessage(m, names.get(String(m.sender)))), hasMore };
};

/** Saves a message and pushes it live to everyone in the chat who still receives messages. */
const sendMessage = async (user, conversationId, { body }) => {
  const { conversation, session } = await loadChat(user, conversationId);
  const reason = closedReason(conversation, user._id, await closingContext(conversation, session));
  if (reason) throw new AppError(CLOSED_MESSAGES[reason], 409, "CHAT_CLOSED");

  const message = await Message.create({
    conversation: conversation._id,
    sender: user._id,
    body,
  });
  await Conversation.updateOne(
    { _id: conversation._id },
    { $set: { lastMessageAt: message.createdAt, lastMessagePreview: previewOf(body) } },
  );
  await setMember(conversation._id, user._id, { lastReadAt: message.createdAt });

  const shaped = toMessage(message, user.fullName);
  const receivers = participantIds(conversation, session).filter(
    (id) => memberOf(conversation, id).state === "ACTIVE",
  );
  emitToUsers(receivers, "message:new", { message: shaped });
  return shaped;
};

const markRead = async (user, conversationId) => {
  const { conversation } = await loadChat(user, conversationId);
  await setMember(conversation._id, user._id, { lastReadAt: new Date() });
  return { read: true };
};

/** Students only: a chat they leave stays readable up to now but sends nothing new. */
const assertStudent = (user) => {
  if (user.role !== Role.STUDENT) {
    throw new AppError("Only students can leave or delete a chat.", 403, "FORBIDDEN");
  }
};

const leaveChat = async (user, conversationId) => {
  assertStudent(user);
  const { conversation } = await loadChat(user, conversationId);
  if (memberOf(conversation, user._id).state === "ACTIVE") {
    await setMember(conversation._id, user._id, { state: "LEFT", stateChangedAt: new Date() });
  }
  return { left: true };
};

/** Students only: the chat and its history disappear for this student, for good. */
const deleteChat = async (user, conversationId) => {
  assertStudent(user);
  const { conversation } = await loadChat(user, conversationId);
  await setMember(conversation._id, user._id, { state: "DELETED", stateChangedAt: new Date() });
  return { deleted: true };
};

/** For video calls: the chat the user may join a call in (anyone who hasn't deleted it). */
const getChatForCall = async (user, conversationId) => {
  const { conversation, session } = await loadChat(user, conversationId);
  return { conversation, participants: participantIds(conversation, session) };
};

module.exports = {
  listConversations,
  openAdvisingChat,
  openSessionChat,
  listMessages,
  sendMessage,
  markRead,
  leaveChat,
  deleteChat,
  getChatForCall,
};
