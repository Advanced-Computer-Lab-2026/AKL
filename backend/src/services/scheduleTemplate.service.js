/**
 * @file scheduleTemplate.service.js
 * @description Coordinator CRUD for standard schedule templates (SchemaPlan.md 3.4, Req 28-29).
 */

const { mongoose } = require("../models/modelUtils");
const {
  ScheduleTemplate,
  CourseOffering,
  SlotGroup,
  Course,
} = require("../models");
const AppError = require("../utils/AppError");
const { getCurrentTerm } = require("../utils/term");

const SLOT_FIELDS = [
  ["lectureSlot", "LECTURE"],
  ["tutorialSlot", "TUTORIAL"],
  ["labSlot", "LAB"],
];

const toMinutes = (hhmm) =>
  Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

/**
 * Finds the first pair of slots that overlap on the same day.
 *
 * @param {{ day: string, startTime: string, endTime: string }[]} slots
 * @returns {[any, any] | null} The clashing pair, or null.
 */
const findClash = (slots) => {
  for (let i = 0; i < slots.length; i += 1) {
    for (let j = i + 1; j < slots.length; j += 1) {
      const [a, b] = [slots[i], slots[j]];
      if (
        a.day === b.day &&
        toMinutes(a.startTime) < toMinutes(b.endTime) &&
        toMinutes(b.startTime) < toMinutes(a.endTime)
      ) {
        return [a, b];
      }
    }
  }
  return null;
};

/**
 * Checks the requested entries against the term's offerings and slots and returns them
 * with the denormalised `course` filled in.
 *
 * @throws {AppError} 400 for unknown offerings/slots, a slot of the wrong type, duplicates or a time clash.
 */
const resolveEntries = async (termId, entries) => {
  const offeringIds = entries.map((e) => e.offering);
  if (new Set(offeringIds).size !== offeringIds.length) {
    throw new AppError(
      "A course can only appear once in a template.",
      400,
      "DUPLICATE_OFFERING",
    );
  }

  const offerings = await CourseOffering.find({
    _id: { $in: offeringIds },
    term: termId,
  }).select("course");
  const offeringById = new Map(offerings.map((o) => [String(o._id), o]));
  const missing = offeringIds.find((id) => !offeringById.has(String(id)));
  if (missing) {
    throw new AppError(
      `Course offering ${missing} was not found in the current term.`,
      400,
      "OFFERING_NOT_FOUND",
    );
  }

  const slotIds = entries.flatMap((e) =>
    SLOT_FIELDS.map(([field]) => e[field]).filter(Boolean),
  );
  const slots = await SlotGroup.find({ _id: { $in: slotIds } });
  const slotById = new Map(slots.map((s) => [String(s._id), s]));

  const resolved = entries.map((entry) => {
    const out = {
      offering: entry.offering,
      course: offeringById.get(String(entry.offering)).course,
    };
    for (const [field, type] of SLOT_FIELDS) {
      const id = entry[field];
      if (!id) continue;
      const slot = slotById.get(String(id));
      if (
        !slot ||
        String(slot.offering) !== String(entry.offering) ||
        slot.type !== type
      ) {
        throw new AppError(
          `${field} ${id} is not a ${type.toLowerCase()} slot of offering ${entry.offering}.`,
          400,
          "INVALID_SLOT",
        );
      }
      out[field] = slot._id;
    }
    return out;
  });

  const used = resolved.flatMap((e) =>
    SLOT_FIELDS.map(([f]) => slotById.get(String(e[f]))).filter(Boolean),
  );
  const clash = findClash(used);
  if (clash) {
    const [a, b] = clash;
    throw new AppError(
      `Two slots overlap on ${a.day}: ${a.startTime}-${a.endTime} and ${b.startTime}-${b.endTime}.`,
      400,
      "SLOT_CLASH",
    );
  }

  return resolved;
};

const duplicateError = () =>
  new AppError(
    "A template already exists for this major, semester and group in the current term.",
    409,
    "TEMPLATE_EXISTS",
  );

const createTemplate = async (user, body) => {
  const term = await getCurrentTerm();
  const entries = await resolveEntries(term._id, body.entries);
  try {
    return await ScheduleTemplate.create({
      ...body,
      entries,
      term: term._id,
      createdBy: user._id,
    });
  } catch (err) {
    throw err.code === 11000 ? duplicateError() : err;
  }
};

const getTemplate = async (templateId) => {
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

const updateTemplate = async (user, templateId, body) => {
  const template = await getTemplate(templateId);
  if (body.entries)
    body.entries = await resolveEntries(template.term, body.entries);
  template.set({ ...body, updatedBy: user._id });
  try {
    return await template.save();
  } catch (err) {
    throw err.code === 11000 ? duplicateError() : err;
  }
};

/** Lists the current term's templates, optionally filtered by major / semester. */
const listTemplates = async ({ major, semester } = {}) => {
  const term = await getCurrentTerm();
  const query = { term: term._id };
  if (major) query.major = major;
  if (semester) query.semester = Number(semester);
  return ScheduleTemplate.find(query)
    .sort({ major: 1, semester: 1, groupNumber: 1 })
    .lean();
};

/** Current-term offerings with their slots: the choices a template can be built from. */
const listOptions = async () => {
  const term = await getCurrentTerm();
  const [offerings, slots] = await Promise.all([
    CourseOffering.find({ term: term._id }).lean(),
    SlotGroup.find({ term: term._id }).sort({ type: 1, groupNumber: 1 }).lean(),
  ]);
  const courses = await Course.find({
    _id: { $in: offerings.map((o) => o.course) },
  })
    .select("code name")
    .lean();
  const courseById = new Map(courses.map((c) => [String(c._id), c]));
  return offerings
    .map((o) => ({
      offering: o._id,
      courseCode: courseById.get(String(o.course)).code,
      courseName: courseById.get(String(o.course)).name,
      slots: slots
        .filter((s) => String(s.offering) === String(o._id))
        .map(({ _id, type, groupNumber, day, startTime, endTime, room }) => ({
          id: _id,
          type,
          groupNumber,
          day,
          startTime,
          endTime,
          room,
        })),
    }))
    .sort((a, b) => a.courseCode.localeCompare(b.courseCode));
};

module.exports = {
  listOptions,
  createTemplate,
  updateTemplate,
  listTemplates,
  getTemplate,
  findClash,
};
