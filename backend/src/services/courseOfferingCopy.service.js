const M = require("../models");
const { Role } = require("../models/enums");
const AppError = require("../utils/AppError");
const transaction = require("../utils/transaction");

// Conflicts are computed from current data, so correcting a draft clears its flags.
const findOfferingConflicts = async (term, offeringIds, session) => {
  const offerings = await M.CourseOffering.find({ term })
    .session(session)
    .lean();
  const byId = new Map(offerings.map((o) => [String(o._id), o]));
  const slots = await M.SlotGroup.find({ term }).session(session).lean();
  const selected = new Set(offeringIds.map(String));
  const conflicts = [];
  for (const slot of slots.filter((s) => selected.has(String(s.offering)))) {
    for (const other of slots) {
      if (
        String(slot._id) === String(other._id) ||
        slot.day !== other.day ||
        slot.startTime >= other.endTime ||
        other.startTime >= slot.endTime
      )
        continue;
      const kinds = [];
      if (slot.room.trim().toUpperCase() === other.room.trim().toUpperCase())
        kinds.push("ROOM");
      const instructors = new Set(
        (byId.get(String(slot.offering))?.instructors || []).map(String),
      );
      if (
        (byId.get(String(other.offering))?.instructors || []).some((i) =>
          instructors.has(String(i)),
        )
      )
        kinds.push("INSTRUCTOR");
      if (kinds.length)
        conflicts.push({
          offering: slot.offering,
          slot: slot._id,
          conflictingOffering: other.offering,
          conflictingSlot: other._id,
          kinds,
          day: slot.day,
          startTime: slot.startTime,
          endTime: slot.endTime,
          room: slot.room,
        });
    }
  }
  return conflicts;
};

const duplicateOfferings = async (
  actor,
  { sourceAcademicYear, sourceSeason, targetTermId },
) => {
  if (actor.role !== Role.ADMINISTRATOR)
    throw new AppError("Administrator access required.", 403, "FORBIDDEN");
  return transaction(async (session) => {
    const source = await M.AcademicTerm.findOne({
      academicYear: sourceAcademicYear,
      season: sourceSeason,
    }).session(session);
    // Serialize copies into the same target, including concurrent invocations: a retry
    // reads the committed offerings and skips them instead of attempting to overwrite.
    const target = await M.AcademicTerm.findOneAndUpdate(
      { _id: targetTermId },
      { $inc: { offeringCopyRevision: 1 } },
      { returnDocument: "after", session },
    );
    if (!source || !target)
      throw new AppError(
        "Source or target term not found.",
        404,
        "TERM_NOT_FOUND",
      );
    if (source.termStart >= target.termStart)
      throw new AppError(
        "The source term must precede the target term.",
        400,
        "INVALID_SOURCE_TERM",
      );
    const originals = await M.CourseOffering.find({ term: source._id })
      .session(session)
      .lean();
    const copied = [],
      skipped = [];
    for (const original of originals) {
      const existing = await M.CourseOffering.findOne({
        course: original.course,
        term: target._id,
      }).session(session);
      if (existing) {
        skipped.push({ course: original.course, offering: existing._id });
        continue;
      }
      const [copy] = await M.CourseOffering.create(
        [
          {
            course: original.course,
            term: target._id,
            instructors: original.instructors,
            eligibleGroups: original.eligibleGroups.map((g) => ({
              major: g.major,
              semester: g.semester,
            })),
            publicationStatus: "UNPUBLISHED",
            createdBy: actor._id,
            updatedBy: actor._id,
          },
        ],
        { session },
      );
      const slots = await M.SlotGroup.find({ offering: original._id })
        .session(session)
        .lean();
      if (slots.length)
        await M.SlotGroup.insertMany(
          slots.map((slot) => ({
            offering: copy._id,
            term: target._id,
            type: slot.type,
            groupNumber: slot.groupNumber,
            day: slot.day,
            startTime: slot.startTime,
            endTime: slot.endTime,
            room: slot.room,
            maxCapacity: slot.maxCapacity,
            assignedCount: 0,
          })),
          { session },
        );
      copied.push({ course: copy.course, offering: copy._id });
    }
    const conflicts = await findOfferingConflicts(
      target._id,
      copied.map((c) => c.offering),
      session,
    );
    return { copied, skipped, conflicts, publicationStatus: "UNPUBLISHED" };
  });
};
module.exports = { duplicateOfferings, findOfferingConflicts };
