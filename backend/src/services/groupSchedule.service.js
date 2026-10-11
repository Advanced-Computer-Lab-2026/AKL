/**
 * @file groupSchedule.service.js
 * @description Coordinator CRUD for group schedules: the lectures shared by a study group (SchemaPlan.md 3.4, Req 28-29).
 */

const { mongoose } = require("../models/modelUtils");
const { GroupSchedule, ScheduleTemplate } = require("../models");
const AppError = require("../utils/AppError");
const { getCurrentTerm } = require("../utils/term");
const { sortAndPage } = require("../utils/sortAndPage");
const { SLOT_FIELDS, resolveEntries } = require("./scheduleEntry.service");

const LECTURE_ONLY = SLOT_FIELDS.filter(([field]) => field.startsWith("lecture"));

const duplicateError = () =>
  new AppError(
    "A group schedule already exists for this major, semester and group in the current term.",
    409,
    "GROUP_EXISTS",
  );

const createGroup = async (user, body) => {
  const term = await getCurrentTerm();
  const entries = await resolveEntries(term._id, body.entries, LECTURE_ONLY);
  try {
    return await GroupSchedule.create({
      ...body,
      entries,
      term: term._id,
      createdBy: user._id,
    });
  } catch (err) {
    throw err.code === 11000 ? duplicateError() : err;
  }
};

/** Loads a current-term group schedule document. */
const findGroup = async (groupId) => {
  if (!mongoose.isValidObjectId(groupId)) {
    throw new AppError("Invalid group schedule ID.", 400, "INVALID_GROUP_ID");
  }
  const term = await getCurrentTerm();
  const group = await GroupSchedule.findOne({ _id: groupId, term: term._id });
  if (!group) {
    throw new AppError("Group schedule not found.", 404, "GROUP_NOT_FOUND");
  }
  return group;
};

/** The group plus the tutorials and labs of all its templates (derived, never stored on the group). */
const getGroup = async (groupId) => {
  const group = await findGroup(groupId);
  const templates = await ScheduleTemplate.find({ groupSchedule: group._id })
    .sort({ templateIdentifier: 1 })
    .lean();
  const slotsOf = (field) => [
    ...new Set(
      templates.flatMap((t) => t.entries.map((e) => e[field]).filter(Boolean).map(String)),
    ),
  ];
  return {
    ...group.toObject(),
    templates: templates.map(({ _id, templateIdentifier, publicationStatus }) => ({
      _id,
      templateIdentifier,
      publicationStatus,
    })),
    tutorialSlots: slotsOf("tutorialSlot"),
    labSlots: slotsOf("labSlot"),
  };
};

/** Lectures are copied into each template, so a group with templates is locked. */
const updateGroup = async (user, groupId, body) => {
  const group = await findGroup(groupId);
  if (await ScheduleTemplate.exists({ groupSchedule: group._id })) {
    throw new AppError(
      "This group schedule already has templates, so it can no longer be changed.",
      409,
      "GROUP_HAS_TEMPLATES",
    );
  }
  if (body.entries) {
    body.entries = await resolveEntries(group.term, body.entries, LECTURE_ONLY);
  }
  group.set({ ...body, updatedBy: user._id });
  try {
    return await group.save();
  } catch (err) {
    throw err.code === 11000 ? duplicateError() : err;
  }
};

/** A group with templates cannot be deleted: its lectures are copied into them. */
const deleteGroup = async (groupId) => {
  const group = await findGroup(groupId);
  if (await ScheduleTemplate.exists({ groupSchedule: group._id })) {
    throw new AppError(
      "This group schedule has templates, so it cannot be deleted.",
      409,
      "GROUP_HAS_TEMPLATES",
    );
  }
  await group.deleteOne();
};

/** Lists the current term's group schedules, optionally filtered by major / semester. */
const listGroups = async ({ major, semester, ...paging } = {}) => {
  const term = await getCurrentTerm();
  const query = { term: term._id };
  if (major) query.major = major;
  if (semester) query.semester = Number(semester);
  const rows = await GroupSchedule.find(query)
    .sort({ major: 1, semester: 1, groupNumber: 1 })
    .lean();
  return sortAndPage(rows, paging, (group, key) =>
    key === "courses" ? group.entries.length : group[key],
  );
};

module.exports = { createGroup, updateGroup, getGroup, findGroup, listGroups, deleteGroup };
