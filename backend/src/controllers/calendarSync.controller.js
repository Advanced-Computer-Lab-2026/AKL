/**
 * @file calendarSync.controller.js
 * @description HTTP handlers for third-party calendar OAuth 2.0 connection and processed schedule synchronization (Req 116).
 */

const calendarSync = require("../services/calendarSync.service");

const getStatus = async (req, res) => {
  res.json({
    success: true,
    data: await calendarSync.getConnectionStatus(req.user),
  });
};

const getOAuthUrl = async (req, res) => {
  res.json({
    success: true,
    data: await calendarSync.getAuthorizationUrl(req.user, req.query),
  });
};

const handleCallback = async (req, res) => {
  res.json({
    success: true,
    data: await calendarSync.handleOAuthCallback(req.user, req.body),
  });
};

const syncSchedule = async (req, res) => {
  res.json({
    success: true,
    data: await calendarSync.syncMyProcessedSchedule(req.user, req.body),
  });
};

const disconnect = async (req, res) => {
  res.json({
    success: true,
    data: await calendarSync.disconnectCalendar(req.user, req.query),
  });
};

module.exports = {
  getStatus,
  getOAuthUrl,
  handleCallback,
  syncSchedule,
  disconnect,
};
