/**
 * @file scheduleEntry.service.js
 * @description Validates schedule entries (offerings, slot types, clashes) for group schedules and templates.
 */

const { CourseOffering, SlotGroup } = require("../models");
const AppError = require("../utils/AppError");

const SLOT_FIELDS = [
  ["lectureSlot", "LECTURE"],
  ["tutorialSlot", "TUTORIAL"],
  ["labSlot", "LAB"],
  ["lectureSlot2", "LECTURE"],
  ["tutorialSlot2", "TUTORIAL"],
  ["labSlot2", "LAB"],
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
 * with the denormalised `course` filled in. Slot fields outside `fields` are ignored.
 *
 * @param {any} termId
 * @param {{ offering: any }[]} entries
 * @param {[string, string][]} [fields] - Which slot fields these entries may carry.
 * @throws {AppError} 400 for unknown offerings/slots, a slot of the wrong type, duplicates or a time clash.
 */
const resolveEntries = async (termId, entries, fields = SLOT_FIELDS) => {
  const offeringIds = entries.map((e) => String(e.offering));
  if (new Set(offeringIds).size !== offeringIds.length) {
    throw new AppError(
      "A course can only appear once in a schedule.",
      400,
      "DUPLICATE_OFFERING",
    );
  }

  const offerings = await CourseOffering.find({
    _id: { $in: offeringIds },
    term: termId,
    publicationStatus: "PUBLISHED",
  }).select("course");
  const offeringById = new Map(offerings.map((o) => [String(o._id), o]));
  const missing = offeringIds.find((id) => !offeringById.has(id));
  if (missing) {
    throw new AppError(
      `Course offering ${missing} was not found among the current term's published offerings.`,
      400,
      "OFFERING_NOT_FOUND",
    );
  }

  const slotIds = entries.flatMap((e) =>
    fields.map(([field]) => e[field]).filter(Boolean),
  );
  const slots = await SlotGroup.find({ _id: { $in: slotIds } });
  const slotById = new Map(slots.map((s) => [String(s._id), s]));

  const resolved = entries.map((entry) => {
    const out = {
      offering: entry.offering,
      course: offeringById.get(String(entry.offering)).course,
    };
    for (const [field, type] of fields) {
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
    fields.map(([f]) => slotById.get(String(e[f]))).filter(Boolean),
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

module.exports = { SLOT_FIELDS, findClash, resolveEntries, toMinutes };
