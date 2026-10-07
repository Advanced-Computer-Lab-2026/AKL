/**
 * @file notification.controller.js
 * @description HTTP handlers for the authenticated user's notifications.
 */

const {
  listNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} = require("../services/notification.service");

const getNotifications = async (req, res) => {
  const result = await listNotifications(req.user._id, req.query);
  res.json({ success: true, ...result });
};

const readNotification = async (req, res) => {
  const notification = await markNotificationAsRead(
    req.user._id,
    req.params.notificationId,
  );
  res.json({ success: true, data: notification });
};

const readAllNotifications = async (req, res) => {
  const result = await markAllNotificationsAsRead(req.user._id);
  res.json({ success: true, data: result });
};

module.exports = {
  getNotifications,
  readNotification,
  readAllNotifications,
};
