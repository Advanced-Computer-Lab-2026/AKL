/**
 * @file slotChangeComparison.service.js
 * @description Req 47 and the checks behind Req 48: what a slot-change request's current slot is
 * compared with. For every other group of the same course and component it works out the seats
 * left and the timetable clashes with the rest of the student's schedule. The comparison table and
 * the approval use the same `replacementProblem`, so what the screen allows is exactly what the
 * server accepts.
 */

const M = require("../models");
const E = require("../models/enums");
const { SLOT_FIELDS, findClash } = require("./scheduleEntry.service");

/**
 * Schedule statuses in which a slot can still be moved: the window for student requests (Ready for
 * Student Review). CHANGE_REQUEST_PENDING is accepted too because older schedules were put in that
 * status by hand; this feature never sets it.
 */
const OPEN_SCHEDULE_STATUSES = Object.freeze([
  E.AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW,
  E.AdvisingWorkflowStatus.CHANGE_REQUEST_PENDING,
]);

const SLOT_FIELD_NAMES = SLOT_FIELDS.map(([field]) => field);

const idOf = (value) => String(value?._id ?? value);

/** A slot as the screens show it; null when there is none (a rejected request has no replacement). */
const slotSummary = (slot) =>
  slot
    ? {
        id: idOf(slot),
        type: slot.type,
        groupNumber: slot.groupNumber,
        day: slot.day,
        startTime: slot.startTime,
        endTime: slot.endTime,
        room: slot.room,
      }
    : null;

const seatsLeft = (slot) => Math.max(0, slot.maxCapacity - slot.assignedCount);

const slotText = (slot) =>
  `${slot.day.charAt(0)}${slot.day.slice(1, 3).toLowerCase()} ${slot.startTime}-${slot.endTime}`;

/** The schedule entry of the request's course, and which of its slot fields holds the current slot. */
const locateCurrentSlot = (schedule, request) => {
  const entry = schedule?.entries.find(
    (e) => idOf(e.offering) === idOf(request.offering),
  );
  const field =
    entry &&
    SLOT_FIELD_NAMES.find(
      (name) => entry[name] && idOf(entry[name]) === idOf(request.currentSlot),
    );
  return { entry, field };
};

/**
 * Why a decision can't move the slot, or null while it can: the schedule must still be Ready for
 * Student Review and still hold the requested slot. A rejection never needs this.
 */
const approvalBlock = (schedule, located) => {
  if (!schedule || schedule.scheduleType !== E.ScheduleType.ADVISING) {
    return {
      code: "SCHEDULE_NOT_FOUND",
      message:
        "The student's schedule no longer exists, so this request can only be rejected.",
    };
  }
  if (!OPEN_SCHEDULE_STATUSES.includes(schedule.workflowStatus)) {
    return {
      code: "SLOT_CHANGE_CLOSED",
      message:
        schedule.workflowStatus === E.AdvisingWorkflowStatus.PROCESSED
          ? "This schedule has been processed and is final, so the slot can no longer be changed."
          : "The schedule is no longer Ready for Student Review, so this request can only be rejected.",
    };
  }
  if (!located.field) {
    return {
      code: "SLOT_NOT_IN_SCHEDULE",
      message:
        "The student's schedule no longer holds this slot, so a replacement can't be applied. You can reject the request.",
    };
  }
  return null;
};

/** Every slot of the schedule except the one being replaced, with the course each belongs to. */
const loadOtherSlots = async (schedule, currentSlotId, session) => {
  const codeBySlot = new Map();
  const courseIds = schedule.entries.map((e) => e.course).filter(Boolean);
  const courses = await M.Course.find({ _id: { $in: courseIds } })
    .select("code")
    .session(session)
    .lean();
  const codeByCourse = new Map(courses.map((c) => [idOf(c), c.code]));
  for (const entry of schedule.entries) {
    for (const name of SLOT_FIELD_NAMES) {
      if (entry[name])
        codeBySlot.set(
          idOf(entry[name]),
          codeByCourse.get(idOf(entry.course)) ?? "another course",
        );
    }
  }
  const ids = [...codeBySlot.keys()].filter((id) => id !== idOf(currentSlotId));
  const slots = await M.SlotGroup.find({ _id: { $in: ids } })
    .session(session)
    .lean();
  return slots.map((slot) => ({
    slot,
    courseCode: codeBySlot.get(idOf(slot)),
  }));
};

/**
 * Why `replacement` can't take the place of the current slot, or null when it can: not the same
 * slot, not one the course already uses, a seat left, and no overlap with the rest of the
 * schedule. Every overlap is returned in `clashes`, not just the first.
 *
 * @param {Object} replacement - A SlotGroup.
 * @param {Object} entry - The schedule entry of this course.
 * @param {{ slot: Object, courseCode: string }[]} others - The schedule's other slots.
 * @returns {{ code: string, message: string, clashes: Object[] } | null}
 */
const replacementProblem = (replacement, currentSlotId, entry, others) => {
  const clashes = others
    .filter(({ slot }) => findClash([replacement, slot]))
    .map(({ slot, courseCode }) => ({
      courseCode,
      type: slot.type,
      day: slot.day,
      startTime: slot.startTime,
      endTime: slot.endTime,
    }));
  if (idOf(replacement) === idOf(currentSlotId)) {
    return {
      code: "SAME_SLOT",
      message: "This is the slot the student already has.",
      clashes,
    };
  }
  if (
    SLOT_FIELD_NAMES.some(
      (name) => entry[name] && idOf(entry[name]) === idOf(replacement),
    )
  ) {
    return {
      code: "ALREADY_HELD",
      message: "The student already attends this group for the same course.",
      clashes,
    };
  }
  if (seatsLeft(replacement) < 1) {
    return {
      code: "SLOT_FULL",
      message: "No seats are left in this group.",
      clashes,
    };
  }
  if (clashes.length) {
    const first = clashes[0];
    return {
      code: "SLOT_CLASH",
      message: `Overlaps ${first.courseCode} ${first.type.toLowerCase()} (${slotText(first)}) in the student's schedule.`,
      clashes,
    };
  }
  return null;
};

/**
 * The comparison a decision is made from: the current slot, then every other group of the same
 * course and component with its seats left, its clashes and whether it can be chosen.
 *
 * @param {Object} request - The slot-change request (lean or document).
 * @param {Object|null} schedule - The student's schedule.
 * @returns {Promise<Object>}
 */
const buildComparison = async (request, schedule) => {
  const located = locateCurrentSlot(schedule, request);
  const block = approvalBlock(schedule, located);
  const current = await M.SlotGroup.findById(request.currentSlot).lean();
  const candidates = await M.SlotGroup.find({
    offering: request.offering,
    type: request.slotType ?? request.componentType,
    _id: { $ne: request.currentSlot },
  })
    .sort({ groupNumber: 1 })
    .lean();
  const others =
    schedule && located.field
      ? await loadOtherSlots(schedule, request.currentSlot, undefined)
      : [];

  return {
    canApprove: block === null,
    approveBlock: block,
    current: current && {
      ...slotSummary(current),
      seatsLeft: seatsLeft(current),
      maxCapacity: current.maxCapacity,
    },
    alternatives: candidates.map((slot) => {
      const problem = located.entry
        ? replacementProblem(slot, request.currentSlot, located.entry, others)
        : null;
      return {
        ...slotSummary(slot),
        seatsLeft: seatsLeft(slot),
        maxCapacity: slot.maxCapacity,
        clashes: problem?.clashes ?? [],
        isSelectable: block === null && problem === null,
        problem: problem && { code: problem.code, message: problem.message },
      };
    }),
  };
};

module.exports = {
  OPEN_SCHEDULE_STATUSES,
  approvalBlock,
  buildComparison,
  idOf,
  loadOtherSlots,
  locateCurrentSlot,
  replacementProblem,
  slotSummary,
};
