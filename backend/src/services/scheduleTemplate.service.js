/**
 * @file scheduleTemplate.service.js
 * @description Coordinator CRUD for schedule templates: tutorial/lab variants of a group schedule (SchemaPlan.md 3.4, Req 28-29).
 */

const { mongoose } = require("../models/modelUtils");
const {
  ScheduleTemplate,
  GroupSchedule,
  CourseOffering,
  SlotGroup,
  Course,
  Schedule,
} = require("../models");
const AppError = require("../utils/AppError");
const { getCurrentTerm } = require("../utils/term");
const { sortAndPage } = require("../utils/sortAndPage");
const { isHumanitiesCourse } = require("../utils/bachelorProject");
const { findGroup } = require("./groupSchedule.service");
const { resolveEntries } = require("./scheduleEntry.service");

/**
 * Builds a template's entries: the group's lecture slots (read-only) plus the picked tutorial
 * and lab slots, then validates the whole week, so a pick that clashes with a lecture fails here.
 *
 * @param {import("mongoose").Document} group
 * @param {{ offering: string, tutorialSlot?: string | null, labSlot?: string | null }[]} picks
 * @throws {AppError} 400 for duplicate picks, a pick outside the group, an invalid slot or a clash.
 */
const buildEntries = async (group, picks) => {
  const ids = picks.map((p) => p.offering);
  if (new Set(ids).size !== ids.length) {
    throw new AppError(
      "A course can only appear once in a template.",
      400,
      "DUPLICATE_OFFERING",
    );
  }
  const inGroup = new Set(group.entries.map((e) => String(e.offering)));
  const stray = ids.find((id) => !inGroup.has(id));
  if (stray) {
    throw new AppError(
      `Course offering ${stray} is not part of this group schedule.`,
      400,
      "OFFERING_NOT_IN_GROUP",
    );
  }
  const pickByOffering = new Map(picks.map((p) => [p.offering, p]));
  return resolveEntries(
    group.term,
    group.entries.map((entry) => {
      const pick = pickByOffering.get(String(entry.offering));
      return {
        offering: entry.offering,
        lectureSlot: entry.lectureSlot,
        lectureSlot2: entry.lectureSlot2,
        tutorialSlot: pick?.tutorialSlot,
        tutorialSlot2: pick?.tutorialSlot2,
        labSlot: pick?.labSlot,
        labSlot2: pick?.labSlot2,
      };
    }),
  );
};

const duplicateError = () =>
  new AppError(
    "This group schedule already has a template with that identifier.",
    409,
    "TEMPLATE_EXISTS",
  );

const createTemplate = async (user, body) => {
  const group = await findGroup(body.groupSchedule);
  const entries = await buildEntries(group, body.entries);
  try {
    return await ScheduleTemplate.create({
      ...body,
      entries,
      term: group.term,
      createdBy: user._id,
    });
  } catch (err) {
    throw err.code === 11000 ? duplicateError() : err;
  }
};

const findTemplate = async (templateId) => {
  if (!mongoose.isValidObjectId(templateId)) {
    throw new AppError("Invalid template ID.", 400, "INVALID_TEMPLATE_ID");
  }
  const template = await ScheduleTemplate.findById(templateId);
  if (!template)
    throw new AppError(
      "Schedule template not found.",
      404,
      "TEMPLATE_NOT_FOUND",
    );
  return template;
};

const GROUP_SUMMARY_FIELDS = "major semester groupNumber";

/** The template with a summary of its group schedule. */
const getTemplate = async (templateId) => {
  const template = await findTemplate(templateId);
  const group = await GroupSchedule.findById(template.groupSchedule)
    .select(GROUP_SUMMARY_FIELDS)
    .lean();
  return { ...template.toObject(), group };
};

/**
 * A template can move to another current-term group schedule. Its tutorial and lab picks are kept
 * for the courses the new group also has, and the whole week is re-validated, so the move fails
 * with SLOT_CLASH when a kept pick overlaps one of the new group's lectures.
 */
const updateTemplate = async (user, templateId, body) => {
  const template = await findTemplate(templateId);
  const isMoving =
    body.groupSchedule !== undefined &&
    String(body.groupSchedule) !== String(template.groupSchedule);
  if (body.entries || isMoving) {
    const group = isMoving
      ? await findGroup(body.groupSchedule)
      : await GroupSchedule.findById(template.groupSchedule);
    const inGroup = new Set(group.entries.map((e) => String(e.offering)));
    const picks =
      body.entries ??
      template.entries
        .filter((e) => inGroup.has(String(e.offering)))
        .map((e) => ({
          offering: String(e.offering),
          tutorialSlot: e.tutorialSlot,
          tutorialSlot2: e.tutorialSlot2,
          labSlot: e.labSlot,
          labSlot2: e.labSlot2,
        }));
    body.entries = await buildEntries(group, picks);
    body.term = group.term;
  }
  template.set({ ...body, updatedBy: user._id });
  try {
    return await template.save();
  } catch (err) {
    throw err.code === 11000 ? duplicateError() : err;
  }
};

/** A template students were assigned to cannot be deleted: their schedules are copies of it. */
const deleteTemplate = async (templateId) => {
  const template = await findTemplate(templateId);
  if (await Schedule.exists({ template: template._id })) {
    throw new AppError(
      "Students are assigned to this template, so it cannot be deleted.",
      409,
      "TEMPLATE_IN_USE",
    );
  }
  await template.deleteOne();
};

/** Lists the current term's templates, optionally filtered by group schedule / major / semester. */
const listTemplates = async ({ groupSchedule, major, semester, ...paging } = {}) => {
  if (groupSchedule && !mongoose.isValidObjectId(groupSchedule)) {
    throw new AppError("Invalid group schedule ID.", 400, "INVALID_GROUP_ID");
  }
  const term = await getCurrentTerm();
  const groupQuery = { term: term._id };
  if (groupSchedule) groupQuery._id = groupSchedule;
  if (major) groupQuery.major = major;
  if (semester) groupQuery.semester = Number(semester);

  const groups = await GroupSchedule.find(groupQuery)
    .select(GROUP_SUMMARY_FIELDS)
    .lean();
  const groupById = new Map(groups.map((g) => [String(g._id), g]));
  const templates = await ScheduleTemplate.find({
    term: term._id,
    groupSchedule: { $in: groups.map((g) => g._id) },
  }).lean();

  const rows = templates
    .map((t) => ({ ...t, group: groupById.get(String(t.groupSchedule)) }))
    .sort(
      (a, b) =>
        a.group.major.localeCompare(b.group.major) ||
        a.group.semester - b.group.semester ||
        a.group.groupNumber - b.group.groupNumber ||
        a.templateIdentifier.localeCompare(b.templateIdentifier, undefined, {
          numeric: true,
        }),
    );
  return sortAndPage(rows, paging, (template, key) => {
    if (key === "courses") return template.entries.length;
    if (key === "status") return template.publicationStatus;
    if (key === "templateIdentifier") return template.templateIdentifier;
    return template.group[key];
  });
};

/** Published current-term offerings with their slots: the choices group schedules and templates are built from. */
const listOptions = async () => {
  const term = await getCurrentTerm();
  const [offerings, slots] = await Promise.all([
    CourseOffering.find({ term: term._id, publicationStatus: "PUBLISHED" }).lean(),
    SlotGroup.find({ term: term._id }).sort({ type: 1, groupNumber: 1 }).lean(),
  ]);
  const courses = await Course.find({
    _id: { $in: offerings.map((o) => o.course) },
  })
    .select("code name courseType majors recommendedSemester offeringSeasons lectureHours tutorialHours labHours")
    .lean();
  const courseById = new Map(courses.map((c) => [String(c._id), c]));
  return offerings
    .filter((o) => courseById.has(String(o.course))) // an offering whose course was deleted cannot be shown
    .map((o) => ({
      offering: o._id,
      courseCode: courseById.get(String(o.course)).code,
      courseName: courseById.get(String(o.course)).name,
      /** Whether the course is normally offered in this term's season. */
      isInSeason: courseById.get(String(o.course)).offeringSeasons.includes(term.season),
      /** Humanities count towards the bachelor project's limit of two (Req 60); everything else is core. */
      isHumanities: isHumanitiesCourse(courseById.get(String(o.course))),
      majors: courseById.get(String(o.course)).majors,
      recommendedSemester: courseById.get(String(o.course)).recommendedSemester,
      lectureHours: courseById.get(String(o.course)).lectureHours,
      tutorialHours: courseById.get(String(o.course)).tutorialHours,
      labHours: courseById.get(String(o.course)).labHours,
      slots: slots
        .filter((s) => String(s.offering) === String(o._id))
        .map(({ _id, type, groupNumber, day, startTime, endTime, room, maxCapacity, assignedCount = 0 }) => ({
          id: _id,
          type,
          groupNumber,
          day,
          startTime,
          endTime,
          room,
          maxCapacity,
          /** Seats still free; processed advising schedules hold seats (drafts do not). */
          remaining: Math.max(0, maxCapacity - assignedCount),
        })),
    }))
    .sort((a, b) => a.courseCode.localeCompare(b.courseCode));
};

module.exports = {
  listOptions,
  createTemplate,
  updateTemplate,
  deleteTemplate,
  listTemplates,
  getTemplate,
};
