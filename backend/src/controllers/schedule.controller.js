/**
 * @file schedule.controller.js
 * @description HTTP handlers for group schedules, schedule templates, template assignment and schedule views.
 */

const groups = require("../services/groupSchedule.service");
const templates = require("../services/scheduleTemplate.service");
const schedules = require("../services/schedule.service");
const scheduleHistory = require("../services/scheduleHistory.service");
const scheduleHistoryPdf = require("../services/scheduleHistoryPdf.service");
const swaps = require("../services/scheduleSwap.service");
const generator = require("../services/scheduleGenerator.service");
const advisingDrafts = require("../services/advisingDraftGenerator.service");
const { sendList } = require("../utils/sortAndPage");

const createGroup = async (req, res) => {
  res.status(201).json({ success: true, data: await groups.createGroup(req.user, req.body) });
};

const updateGroup = async (req, res) => {
  res.json({ success: true, data: await groups.updateGroup(req.user, req.params.groupId, req.body) });
};

const deleteGroup = async (req, res) => {
  await groups.deleteGroup(req.params.groupId);
  res.json({ success: true, data: null });
};

const deleteTemplate = async (req, res) => {
  await templates.deleteTemplate(req.params.templateId);
  res.json({ success: true, data: null });
};

const listGroups = async (req, res) => {
  sendList(res, await groups.listGroups(req.query));
};

const getGroup = async (req, res) => {
  res.json({ success: true, data: await groups.getGroup(req.params.groupId) });
};

const createTemplate = async (req, res) => {
  res.status(201).json({ success: true, data: await templates.createTemplate(req.user, req.body) });
};

const updateTemplate = async (req, res) => {
  res.json({ success: true, data: await templates.updateTemplate(req.user, req.params.templateId, req.body) });
};

const listTemplates = async (req, res) => {
  sendList(res, await templates.listTemplates(req.query));
};

const listOptions = async (req, res) => {
  res.json({ success: true, data: await templates.listOptions() });
};

const getTemplate = async (req, res) => {
  res.json({ success: true, data: await templates.getTemplate(req.params.templateId) });
};

const assignTemplate = async (req, res) => {
  const data = await schedules.assignStudentToTemplate(req.user, req.params.studentId, req.body.templateId);
  res.json({ success: true, data });
};

const getMySchedule = async (req, res) => {
  res.json({ success: true, data: await schedules.getScheduleView(req.user, req.user) });
};

/** Req 34: the logged-in normal student's whole-schedule swap options. */
const getMySwapOptions = async (req, res) => {
  res.json({ success: true, data: await swaps.getSwapOptions(req.user) });
};

const getStudentSchedule = async (req, res) => {
  res.json({ success: true, data: await schedules.getStudentScheduleView(req.user, req.params.studentId) });
};

const getScheduleHistory = async (req, res) => {
  const result = await scheduleHistory.list(req.user, req.query);
  res.json({ success: true, ...result });
};

const exportScheduleHistory = async (req, res) => {
  const { rows, student } = await scheduleHistory.listForExport(
    req.user,
    req.query,
  );
  const pdf = await scheduleHistoryPdf.buildScheduleHistoryPdf(rows, {
    ...req.query,
    student,
  });
  res
    .type("application/pdf")
    .attachment(scheduleHistoryPdf.scheduleHistoryFileName(req.query.studentId))
    .send(pdf);
};

const csvCell = (value) => {
  const text = value == null ? "" : String(value);
  const safeText = /^[\t\r\n ]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
};

const exportScheduleHistoryCsv = async (req, res) => {
  const { rows } = await scheduleHistory.listForExport(req.user, req.query);
  const csvRows = [
    [
      "Student",
      "Student ID",
      "Action",
      "Schedule version",
      "Staff member",
      "Staff email",
      "Staff role",
      "Date and time (UTC)",
      "Reopening reason",
    ],
    ...rows.map((row) => [
      row.student.fullName,
      row.student.studentId,
      row.action === "PROCESSED" ? "Processed" : "Reopened",
      row.scheduleVersion,
      row.staff.fullName,
      row.staff.email,
      row.staff.role,
      new Date(row.createdAt).toISOString(),
      row.reason,
    ]),
  ];
  const csv = csvRows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  res
    .type("text/csv; charset=utf-8")
    .attachment(
      `schedule-history-${req.query.studentId ? "student" : "all-students"}.csv`,
    )
    .send(`\uFEFF${csv}`);
};

const markReady = async (req, res) => {
  await schedules.markReadyForStudentReview(req.user, req.params.studentId);
  res.json({ success: true, data: { workflowStatus: "READY_FOR_STUDENT_REVIEW" } });
};

const saveDraft = async (req, res) => {
  const { workflowStatus } = await schedules.saveDraftSchedule(
    req.user,
    req.params.studentId,
    req.body.entries,
  );
  res.json({ success: true, data: { workflowStatus } });
};

const previewGroups = async (req, res) => {
  res.json({ success: true, data: await generator.previewGroups(req.body) });
};

const generateGroups = async (req, res) => {
  res.status(201).json({ success: true, data: await generator.generateGroups(req.user, req.body) });
};

const previewTemplates = async (req, res) => {
  res.json({ success: true, data: await generator.previewTemplates(req.body) });
};

const generateTemplates = async (req, res) => {
  res.status(201).json({ success: true, data: await generator.generateTemplates(req.user, req.body) });
};

const previewDemo = async (req, res) => {
  res.json({ success: true, data: await generator.previewDemo(req.body) });
};

const autoDraft = async (req, res) => {
  res.json({ success: true, data: await advisingDrafts.autoDraft(req.user, req.params.studentId, req.body) });
};

module.exports = {
  previewGroups,
  generateGroups,
  previewTemplates,
  generateTemplates,
  previewDemo,
  autoDraft,
  getScheduleHistory,
  exportScheduleHistory,
  exportScheduleHistoryCsv,
  saveDraft,
  markReady,
  createGroup,
  updateGroup,
  listGroups,
  deleteGroup,
  deleteTemplate,
  getGroup,
  createTemplate,
  updateTemplate,
  listTemplates,
  listOptions,
  getTemplate,
  assignTemplate,
  getMySchedule,
  getMySwapOptions,
  getStudentSchedule,
};
