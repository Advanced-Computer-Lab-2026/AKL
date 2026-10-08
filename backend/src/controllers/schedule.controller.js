/**
 * @file schedule.controller.js
 * @description HTTP handlers for schedule templates, group assignment and schedule views.
 */

const templates = require("../services/scheduleTemplate.service");
const schedules = require("../services/schedule.service");

const createTemplate = async (req, res) => {
  res.status(201).json({ success: true, data: await templates.createTemplate(req.user, req.body) });
};

const updateTemplate = async (req, res) => {
  res.json({ success: true, data: await templates.updateTemplate(req.user, req.params.templateId, req.body) });
};

const listTemplates = async (req, res) => {
  res.json({ success: true, data: await templates.listTemplates(req.query) });
};

const listOptions = async (req, res) => {
  res.json({ success: true, data: await templates.listOptions() });
};

const getTemplate = async (req, res) => {
  res.json({ success: true, data: await templates.getTemplate(req.params.templateId) });
};

const assignGroup = async (req, res) => {
  const data = await schedules.assignStudentToGroup(req.user, req.params.studentId, req.body.groupNumber);
  res.json({ success: true, data });
};

const getMySchedule = async (req, res) => {
  res.json({ success: true, data: await schedules.getScheduleView(req.user, req.user) });
};

const getStudentSchedule = async (req, res) => {
  res.json({ success: true, data: await schedules.getStudentScheduleView(req.user, req.params.studentId) });
};

module.exports = {
  createTemplate,
  updateTemplate,
  listTemplates,
  listOptions,
  getTemplate,
  assignGroup,
  getMySchedule,
  getStudentSchedule,
};
