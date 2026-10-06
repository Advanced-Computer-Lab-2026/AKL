/**
 * @file notification.service.js
 * @description Notification retrieval and read-state business logic.
 */

const mongoose = require("mongoose");
const { Notification } = require("../models");
const {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
} = require("../config/constants");
const AppError = require("../utils/AppError");

const parsePositiveInteger = (value, fallback, maximum) => {
  const parsed = Number.parseInt(value, 10);

  if (!Number.isInteger(parsed) || parsed < 1) {
    return fallback;
  }

  return Math.min(parsed, maximum);
};

const listNotifications = async (
  userId,
  { page = DEFAULT_PAGE, limit = DEFAULT_LIMIT, unreadOnly } = {},
) => {
  const resolvedPage = parsePositiveInteger(page, DEFAULT_PAGE);
  const resolvedLimit = parsePositiveInteger(limit, DEFAULT_LIMIT, MAX_LIMIT);
  const query = { recipient: userId };

  if (unreadOnly === "true") {
    query.isRead = false;
  }

  const [total, notifications] = await Promise.all([
    Notification.countDocuments(query),
    Notification.find(query)
      .sort({ createdAt: -1 })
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
      unreadOnly: unreadOnly === "true",
    },
  };
};

const markNotificationAsRead = async (userId, notificationId) => {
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
  const result = await Notification.updateMany(
    { recipient: userId, isRead: false },
    { $set: { isRead: true } },
  );

  return { updatedCount: result.modifiedCount };
};

module.exports = {
  listNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
};
