/**
 * @file notification.service.js
 * @description Notification retrieval, read-state management, and role/studentType-scoped
 * notification emission for Reqs 5, 117, 119, 120, and 121.
 */

const mongoose = require("mongoose");
const models = require("../models");
const {
  AdvisingStatus,
  NotificationType,
  RelatedModel,
  Role,
  StudentType,
} = require("../models/enums");
const {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
} = require("../config/constants");
const AppError = require("../utils/AppError");

/**
 * Allowed notification types per StudentType (Req 117):
 * - NORMAL students only receive group-based schedule swap events.
 * - ADVISING students only receive advising schedule, extra-hours, financial, graduation-plan, and exit-exam events.
 */
const ALLOWED_STUDENT_NOTIFICATION_TYPES = Object.freeze({
  [StudentType.NORMAL]: new Set([
    NotificationType.SWAP_REQUEST_OPEN,
    NotificationType.SWAP_COMPLETED,
    NotificationType.ROOM_REQUEST_DECIDED,
  ]),
  [StudentType.ADVISING]: new Set([
    NotificationType.ADVISING_SCHEDULE_READY_FOR_REVIEW,
    NotificationType.SLOT_CHANGE_DECIDED,
    NotificationType.SCHEDULE_PROCESSED,
    NotificationType.SCHEDULE_REOPENED,
    NotificationType.EXTRA_HOURS_DECIDED,
    NotificationType.PAYMENT_COMPLETED,
    NotificationType.CHARGE_DEFERRED,
    NotificationType.REFUND_ISSUED,
    NotificationType.GRADUATION_PLAN_DECIDED,
    NotificationType.EXIT_EXAM_DECIDED,
    NotificationType.ROOM_REQUEST_DECIDED,
  ]),
});

const parsePositiveInteger = (value, fallback, maximum) => {
  const parsed = Number.parseInt(value, 10);

  if (!Number.isInteger(parsed) || parsed < 1) {
    return fallback;
  }

  return maximum ? Math.min(parsed, maximum) : parsed;
};

const listNotifications = async (
  userId,
  { page = DEFAULT_PAGE, limit = DEFAULT_LIMIT, unreadOnly } = {},
) => {
  const { Notification } = models;
  const resolvedPage = parsePositiveInteger(page, DEFAULT_PAGE);
  const resolvedLimit = parsePositiveInteger(limit, DEFAULT_LIMIT, MAX_LIMIT);
  const query = { recipient: userId };

  if (unreadOnly === "true" || unreadOnly === true) {
    query.isRead = false;
  }

  const [total, notifications] = await Promise.all([
    Notification.countDocuments(query),
    Notification.find(query)
      .sort({ isRead: 1, createdAt: -1 })
      .skip((resolvedPage - 1) * resolvedLimit)
      .limit(resolvedLimit)
      .lean(),
  ]);

  return {
    data: notifications,
    meta: {
      page: resolvedPage,
      limit: resolvedLimit,
      total,
      unreadOnly: unreadOnly === "true" || unreadOnly === true,
    },
  };
};

const markNotificationAsRead = async (userId, notificationId) => {
  const { Notification } = models;
  if (!mongoose.isValidObjectId(notificationId)) {
    throw new AppError(
      "Invalid notification ID.",
      400,
      "INVALID_NOTIFICATION_ID",
    );
  }

  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, recipient: userId },
    { $set: { isRead: true } },
    { new: true, runValidators: true },
  ).lean();

  if (!notification) {
    throw new AppError(
      "Notification not found.",
      404,
      "NOTIFICATION_NOT_FOUND",
    );
  }

  return notification;
};

const markAllNotificationsAsRead = async (userId) => {
  const { Notification } = models;
  const result = await Notification.updateMany(
    { recipient: userId, isRead: false },
    { $set: { isRead: true } },
  );

  return { updatedCount: result.modifiedCount };
};

/**
 * Low-level helper to persist one notification document with optional session and deduplication key.
 * Gracefully handles partial model mocks in unit tests and duplicate `dedupeKey` collisions (11000).
 */
const createNotificationDoc = async (payload, session) => {
  const { Notification } = models;
  if (!Notification || typeof Notification.create !== "function") {
    return null;
  }

  const doc = {
    recipient: payload.recipient,
    type: payload.type,
    title: payload.title,
    message: payload.message,
    ...(payload.related ? { related: payload.related } : {}),
    ...(payload.dedupeKey ? { dedupeKey: payload.dedupeKey } : {}),
  };

  try {
    if (session) {
      const created = await Notification.create([doc], { session });
      return Array.isArray(created) ? created[0] : created;
    }
    return await Notification.create(doc);
  } catch (err) {
    if (err?.code === 11000 && payload.dedupeKey) {
      return null;
    }
    throw err;
  }
};

/**
 * Creates a notification for a student, strictly enforcing that the notification `type`
 * matches the student's `studentType` (`NORMAL` vs `ADVISING`) per Req 117.
 *
 * @param {Object} params
 * @param {import("mongoose").Types.ObjectId|string} params.studentId
 * @param {string} [params.studentType] - Optional pre-loaded StudentType ('NORMAL' | 'ADVISING').
 * @param {string} params.type - NotificationType value.
 * @param {string} params.title
 * @param {string} params.message
 * @param {{ model: string, id: any }} [params.related]
 * @param {string} [params.dedupeKey]
 * @param {import("mongoose").ClientSession} [params.session]
 * @returns {Promise<Object|null>}
 */
const notifyStudent = async ({
  studentId,
  studentType,
  type,
  title,
  message,
  related,
  dedupeKey,
  session,
}) => {
  const { User, Notification } = models;
  if (!Notification || typeof Notification.create !== "function") {
    return null;
  }

  let resolvedStudentType = studentType;
  if (!resolvedStudentType) {
    if (!User || typeof User.findOne !== "function") return null;
    const query = User.findOne({
      _id: studentId,
      role: Role.STUDENT,
      isActive: true,
    }).select("studentProfile.studentType");
    if (session && typeof query.session === "function") {
      query.session(session);
    }
    const student =
      typeof query.lean === "function" ? await query.lean() : await query;
    if (!student?.studentProfile?.studentType) {
      return null;
    }
    resolvedStudentType = student.studentProfile.studentType;
  }

  const allowedSet = ALLOWED_STUDENT_NOTIFICATION_TYPES[resolvedStudentType];
  if (!allowedSet || !allowedSet.has(type)) {
    return null;
  }

  return createNotificationDoc(
    {
      recipient: studentId,
      type,
      title,
      message,
      related,
      dedupeKey,
    },
    session,
  );
};

/**
 * Creates a notification for an active advisor (Reqs 119, 121).
 *
 * @param {Object} params
 * @param {import("mongoose").Types.ObjectId|string} params.advisorId
 * @param {string} params.type
 * @param {string} params.title
 * @param {string} params.message
 * @param {{ model: string, id: any }} [params.related]
 * @param {string} [params.dedupeKey]
 * @param {import("mongoose").ClientSession} [params.session]
 * @returns {Promise<Object|null>}
 */
const notifyAdvisor = async ({
  advisorId,
  type,
  title,
  message,
  related,
  dedupeKey,
  session,
}) => {
  const { User, Notification } = models;
  if (!Notification || typeof Notification.create !== "function") {
    return null;
  }

  if (User && typeof User.findOne === "function") {
    const query = User.findOne({
      _id: advisorId,
      role: Role.ADVISOR,
      isActive: true,
    }).select("advisorProfile.advisingStatus");
    if (session && typeof query.session === "function") {
      query.session(session);
    }
    const advisor =
      typeof query.lean === "function" ? await query.lean() : await query;
    if (
      !advisor ||
      advisor.advisorProfile?.advisingStatus === AdvisingStatus.REMOVED
    ) {
      return null;
    }
  }

  return createNotificationDoc(
    {
      recipient: advisorId,
      type,
      title,
      message,
      related,
      dedupeKey,
    },
    session,
  );
};

/**
 * Creates a notification for all active coordinators (Reqs 120, 121).
 *
 * @param {Object} params
 * @param {string} params.type
 * @param {string} params.title
 * @param {string} params.message
 * @param {{ model: string, id: any }} [params.related]
 * @param {string} [params.dedupeKeyPrefix] - Optional prefix; combined as `${dedupeKeyPrefix}:${coordinator._id}`
 * @param {import("mongoose").ClientSession} [params.session]
 * @returns {Promise<Object[]>}
 */
const notifyCoordinators = async ({
  type,
  title,
  message,
  related,
  dedupeKeyPrefix,
  session,
}) => {
  const { User, Notification } = models;
  if (
    !Notification ||
    typeof Notification.create !== "function" ||
    !User ||
    typeof User.find !== "function"
  ) {
    return [];
  }

  const query = User.find({
    role: Role.COORDINATOR,
    isActive: true,
  }).select("_id");
  if (session && typeof query.session === "function") {
    query.session(session);
  }
  const coordinators =
    typeof query.lean === "function" ? await query.lean() : await query;
  if (!Array.isArray(coordinators) || coordinators.length === 0) {
    return [];
  }

  const created = [];
  for (const coordinator of coordinators) {
    const doc = await createNotificationDoc(
      {
        recipient: coordinator._id,
        type,
        title,
        message,
        related,
        dedupeKey: dedupeKeyPrefix
          ? `${dedupeKeyPrefix}:${String(coordinator._id)}`
          : undefined,
      },
      session,
    );
    if (doc) created.push(doc);
  }
  return created;
};

/* ------------------------------ Domain Emitters (Reqs 117, 119, 120) ------------------------------ */

/**
 * Req 117 (Normal Student): Emits a notification when a group-based schedule swap request
 * is opened or completed for the student.
 */
const emitSwapNotification = async ({
  studentId,
  status,
  scheduleId,
  groupNumber,
  tutorial,
  session,
}) => {
  const isCompleted = status === "SWAP_COMPLETED";
  const type = isCompleted
    ? NotificationType.SWAP_COMPLETED
    : NotificationType.SWAP_REQUEST_OPEN;
  const targetLabel = tutorial
    ? `group ${groupNumber} (${tutorial})`
    : groupNumber
      ? `group ${groupNumber}`
      : "your requested study group";

  return notifyStudent({
    studentId,
    type,
    title: isCompleted
      ? "Schedule swap completed"
      : "Schedule swap request open",
    message: isCompleted
      ? `Your group-based schedule swap to ${targetLabel} is complete.`
      : `Your request to swap to ${targetLabel} is now open and awaiting a matching swap.`,
    related: scheduleId
      ? { model: RelatedModel.SCHEDULE, id: scheduleId }
      : undefined,
    session,
  });
};

/**
 * Req 119 (Advisor): Emits a notification when an assigned advising student submits
 * or withdraws a slot-change request.
 */
const emitSlotChangeSubmittedNotification = async ({
  student,
  advisorId,
  requestId,
  action = "SUBMITTED",
  courseCode,
  session,
}) => {
  const resolvedAdvisorId =
    advisorId ||
    student?.studentProfile?.advisorHistory?.find((entry) => !entry.endedAt)
      ?.advisor;
  if (!resolvedAdvisorId) return null;

  const isWithdrawn = action === "WITHDRAWN";
  const type = isWithdrawn
    ? NotificationType.SLOT_CHANGE_WITHDRAWN
    : NotificationType.SLOT_CHANGE_SUBMITTED;
  const studentLabel = student?.studentProfile?.studentId
    ? `${student.fullName} (${student.studentProfile.studentId})`
    : student?.fullName || "An assigned student";
  const courseSuffix = courseCode ? ` for ${courseCode}` : "";

  return notifyAdvisor({
    advisorId: resolvedAdvisorId,
    type,
    title: isWithdrawn
      ? "Slot-change request withdrawn"
      : "Slot-change request submitted",
    message: isWithdrawn
      ? `${studentLabel} withdrew their slot-change request${courseSuffix}.`
      : `${studentLabel} submitted a slot-change request${courseSuffix}.`,
    related: requestId
      ? { model: RelatedModel.SLOT_CHANGE_REQUEST, id: requestId }
      : student?._id
        ? { model: RelatedModel.USER, id: student._id }
        : undefined,
    session,
  });
};

/**
 * Req 117 (Advising Student): Emits a notification when an advisor or coordinator decides
 * on the student's slot-change request.
 */
const emitSlotChangeDecisionNotification = async ({
  studentId,
  decision,
  requestId,
  courseCode,
  session,
}) => {
  const normalized = String(decision || "").toUpperCase();
  const courseSuffix = courseCode ? ` for ${courseCode}` : "";
  return notifyStudent({
    studentId,
    type: NotificationType.SLOT_CHANGE_DECIDED,
    title: `Slot-change request ${normalized.toLowerCase()}`,
    message: `Your slot-change request${courseSuffix} has been ${normalized.toLowerCase()}.`,
    related: requestId
      ? { model: RelatedModel.SLOT_CHANGE_REQUEST, id: requestId }
      : undefined,
    session,
  });
};

/**
 * Req 120 (Coordinator): Emits a notification when a graduation plan is submitted.
 */
const emitGraduationPlanSubmittedNotification = async ({
  student,
  planId,
  session,
}) => {
  const studentLabel = student?.studentProfile?.studentId
    ? `${student.fullName} (${student.studentProfile.studentId})`
    : student?.fullName || "A student";

  return notifyCoordinators({
    type: NotificationType.GRADUATION_PLAN_SUBMITTED,
    title: "Graduation plan submitted",
    message: `A graduation plan for ${studentLabel} has been submitted and requires review.`,
    related: planId
      ? { model: RelatedModel.GRADUATION_PLAN, id: planId }
      : student?._id
        ? { model: RelatedModel.USER, id: student._id }
        : undefined,
    session,
  });
};

/**
 * Req 117 (Advising Student): Emits a notification when a graduation plan decision is recorded.
 */
const emitGraduationPlanDecisionNotification = async ({
  studentId,
  decision,
  planId,
  session,
}) => {
  const normalized = String(decision || "").toUpperCase();
  if (normalized === "REJECTED") {
    return null;
  }
  return notifyStudent({
    studentId,
    type: NotificationType.GRADUATION_PLAN_DECIDED,
    title: `Graduation plan ${normalized.toLowerCase()}`,
    message: `Your graduation plan has been ${normalized.toLowerCase()}.`,
    related: planId
      ? { model: RelatedModel.GRADUATION_PLAN, id: planId }
      : undefined,
    session,
  });
};

/**
 * Req 120 (Coordinator): Emits a notification when an exit-exam request requires action.
 */
const emitExitExamActionRequiredNotification = async ({
  student,
  requestId,
  courseCode,
  session,
}) => {
  const studentLabel = student?.studentProfile?.studentId
    ? `${student.fullName} (${student.studentProfile.studentId})`
    : student?.fullName || "A student";
  const courseSuffix = courseCode ? ` for ${courseCode}` : "";

  return notifyCoordinators({
    type: NotificationType.EXIT_EXAM_ACTION_REQUIRED,
    title: "Exit-exam request requires action",
    message: `An exit-exam request${courseSuffix} for ${studentLabel} requires coordinator action.`,
    related: requestId
      ? { model: RelatedModel.EXIT_EXAM_REQUEST, id: requestId }
      : student?._id
        ? { model: RelatedModel.USER, id: student._id }
        : undefined,
    session,
  });
};

/**
 * Req 117 (Advising Student): Emits a notification when an exit-exam decision is recorded.
 */
const emitExitExamDecisionNotification = async ({
  studentId,
  decision,
  requestId,
  courseCode,
  session,
}) => {
  const normalized = String(decision || "").toUpperCase();
  const courseSuffix = courseCode ? ` for ${courseCode}` : "";
  return notifyStudent({
    studentId,
    type: NotificationType.EXIT_EXAM_DECIDED,
    title: `Exit-exam request ${normalized.toLowerCase()}`,
    message: `Your exit-exam request${courseSuffix} has been ${normalized.toLowerCase()}.`,
    related: requestId
      ? { model: RelatedModel.EXIT_EXAM_REQUEST, id: requestId }
      : undefined,
    session,
  });
};

/**
 * Req 120 (Coordinator): Emits a notification when a financial-reversal request requires action.
 */
const emitFinancialReversalActionRequiredNotification = async ({
  student,
  requestId,
  amountEgp,
  session,
}) => {
  const studentLabel = student?.studentProfile?.studentId
    ? `${student.fullName} (${student.studentProfile.studentId})`
    : student?.fullName || "A student";
  const amountSuffix = amountEgp ? ` (${amountEgp} EGP)` : "";

  return notifyCoordinators({
    type: NotificationType.FINANCIAL_REVERSAL_ACTION_REQUIRED,
    title: "Financial reversal requires action",
    message: `A financial-reversal request${amountSuffix} for ${studentLabel} requires coordinator action.`,
    related: requestId
      ? { model: RelatedModel.FINANCIAL_REVERSAL_REQUEST, id: requestId }
      : student?._id
        ? { model: RelatedModel.USER, id: student._id }
        : undefined,
    session,
  });
};

/**
 * Room reservations (Coordinator): a student sent a room request that waits for a decision.
 */
const emitRoomRequestActionRequiredNotification = async ({
  student,
  requestId,
  roomTypeLabel,
  when,
  session,
}) => {
  const studentLabel = student?.studentProfile?.studentId
    ? `${student.fullName} (${student.studentProfile.studentId})`
    : student?.fullName || "A student";
  return notifyCoordinators({
    type: NotificationType.ROOM_REQUEST_ACTION_REQUIRED,
    title: "Room request requires action",
    message: `${studentLabel} asked for a ${roomTypeLabel} on ${when}.`,
    related: requestId
      ? { model: RelatedModel.ROOM_REQUEST, id: requestId }
      : undefined,
    session,
  });
};

/**
 * Room reservations (Student): the coordinator accepted or rejected a room request. A rejection
 * carries the reason, written by the coordinator or fixed for a full room type.
 */
const emitRoomRequestDecisionNotification = async ({
  studentId,
  studentType,
  decision,
  requestId,
  roomName,
  when,
  note,
  session,
}) => {
  const accepted = decision === "APPROVED";
  return notifyStudent({
    studentId,
    studentType,
    type: NotificationType.ROOM_REQUEST_DECIDED,
    title: accepted ? "Room request accepted" : "Room request rejected",
    message: accepted
      ? `Your room request for ${when} is accepted. Your room is ${roomName}.${note ? ` Note: ${note}` : ""}`
      : `Your room request for ${when} was rejected. ${note}`,
    related: requestId
      ? { model: RelatedModel.ROOM_REQUEST, id: requestId }
      : undefined,
    dedupeKey: requestId ? `room-request:${requestId}:decision` : undefined,
    session,
  });
};

module.exports = {
  ALLOWED_STUDENT_NOTIFICATION_TYPES,
  emitRoomRequestActionRequiredNotification,
  emitRoomRequestDecisionNotification,
  listNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  notifyStudent,
  notifyAdvisor,
  notifyCoordinators,
  emitSwapNotification,
  emitSlotChangeSubmittedNotification,
  emitSlotChangeDecisionNotification,
  emitGraduationPlanSubmittedNotification,
  emitGraduationPlanDecisionNotification,
  emitExitExamActionRequiredNotification,
  emitExitExamDecisionNotification,
  emitFinancialReversalActionRequiredNotification,
};
