/**
 * @file advisingDraftGenerator.service.js
 * @description Builds an advising student's DRAFT schedule automatically: the mandatory courses first, then the
 * courses of the student's semester, with the slots that leave the fewest gaps. Some of the hour allowance is
 * kept free so the advisor can add courses. The draft is only saved, never marked ready.
 */

const { Schedule, SlotGroup } = require("../models");
const { AdvisingWorkflowStatus, ScheduleType } = require("../models/enums");
const { creditHoursOf } = require("../utils/creditHours");
const { getCurrentTerm } = require("../utils/term");
const { optimize, weekStats, slotsNeeded } = require("../utils/scheduleOptimizer");
const R = require("./extraHoursRules.service");
const AppError = require("../utils/AppError");
const { findEligibleOfferings } = require("./eligibleCourses.service");
const { getMandatoryCourses } = require("./mandatoryCourses.service");
const { saveDraft } = require("./advisingLifecycle.service");
const { TYPES } = require("./scheduleGenerator.service");

/** Hours kept free of the allowance for the advisor to add courses. */
const DEFAULT_RESERVE_HOURS = 6;
const EDITABLE = [AdvisingWorkflowStatus.NOT_STARTED, AdvisingWorkflowStatus.DRAFT, AdvisingWorkflowStatus.REOPENED];

/** The student's allowance for the term, or null when none is defined (semesters 1-2). */
const allowanceFor = (student, term) => {
  try {
    return R.allowanceWithProject(R.allowance(student.studentProfile).standard, student, term);
  } catch (err) {
    if (err.code === "ALLOWANCE_UNDEFINED") return null;
    throw err;
  }
};

/**
 * Chooses the courses of the draft: all mandatory ones, then the semester's courses while they fit under
 * the allowance minus the reserve.
 *
 * @returns {{ included: Object[], dropped: Object[] }} Entries are `{ offering, course, mandatory, hours }`.
 */
const chooseCourses = (mandatory, semesterCourses, allowed, reserveHours) => {
  const included = mandatory.map((e) => ({ ...e, mandatory: true, hours: creditHoursOf(e.course) }));
  const dropped = [];
  let total = included.reduce((sum, e) => sum + e.hours, 0);
  for (const e of semesterCourses) {
    const hours = creditHoursOf(e.course);
    if (allowed === null || total + hours <= allowed - reserveHours) {
      included.push({ ...e, mandatory: false, hours });
      total += hours;
    } else {
      dropped.push({ courseCode: e.course.code, creditHours: hours, reason: "Kept free for the advisor: over the hour allowance." });
    }
  }
  return { included, dropped };
};

/**
 * Picks the slots of every included course; when no clash-free week exists, the last non-mandatory course is
 * dropped and it tries again.
 */
const pickWeek = (included, dropped, slotsByOffering) => {
  const courses = [...included];
  for (;;) {
    const items = courses.flatMap((e) =>
      Object.keys(TYPES)
        .filter((type) => slotsNeeded(e.course[TYPES[type].hours]) > 0)
        .map((type) => ({
          entry: e,
          type,
          need: slotsNeeded(e.course[TYPES[type].hours]),
          candidates: (slotsByOffering.get(String(e.offering._id)) ?? []).filter((s) => s.type === type),
        })),
    );
    const picks = optimize(items);
    if (picks) return { courses, items: items.map((item, i) => ({ ...item, picks: picks[i] })) };
    const last = courses.map((e) => e.mandatory).lastIndexOf(false);
    if (last === -1) {
      throw new AppError(
        "The mandatory courses have no clash-free set of slots with free seats.",
        409,
        "NO_CLASH_FREE_SCHEDULE",
      );
    }
    const [removed] = courses.splice(last, 1);
    dropped.push({ courseCode: removed.course.code, creditHours: removed.hours, reason: "No clash-free slots with free seats." });
  }
};

/**
 * @param {Object} actor - The advisor (must be assigned to the student) or coordinator.
 * @param {string} studentId
 * @param {{ reserveHours?: number, dryRun?: boolean }} [options]
 * @returns {Promise<Object>} The courses with their slots, dropped courses, hours, and whether it was saved.
 * @throws {AppError} 409 INVALID_WORKFLOW_STATE unless the schedule is editable, 409 NO_CLASH_FREE_SCHEDULE.
 */
const autoDraft = async (actor, studentId, { reserveHours = DEFAULT_RESERVE_HOURS, dryRun = false } = {}) => {
  await R.assertStaff(actor);
  const student = await R.studentFor(studentId);
  R.assertAssignedAdvisor(actor, student);
  const term = await getCurrentTerm();

  const existing = await Schedule.findOne({ student: student._id, term: term._id }).lean();
  if (existing && (existing.scheduleType !== ScheduleType.ADVISING || !EDITABLE.includes(existing.workflowStatus))) {
    R.fail("Only drafts can be edited.", "INVALID_WORKFLOW_STATE");
  }

  const [{ mandatoryCourses }, eligible] = await Promise.all([
    getMandatoryCourses(student._id),
    findEligibleOfferings(student, term),
  ]);
  const mandatoryIds = new Set(mandatoryCourses.map((c) => c.courseId));
  const mandatory = eligible.filter(({ course }) => mandatoryIds.has(String(course._id)));
  const semesterCourses = eligible
    .filter(
      ({ course }) =>
        !mandatoryIds.has(String(course._id)) && course.recommendedSemester === student.studentProfile.currentSemester,
    )
    .sort((a, b) => a.course.code.localeCompare(b.course.code));
  const unavailable = mandatoryCourses
    .filter((c) => !mandatory.some(({ course }) => String(course._id) === c.courseId))
    .map((c) => ({ courseCode: c.courseCode, creditHours: c.creditHours, reason: "Mandatory, but not offered this term." }));

  const allowed = allowanceFor(student, term);
  const { included, dropped } = chooseCourses(mandatory, semesterCourses, allowed, reserveHours);
  dropped.push(...unavailable);

  // Seats the student's own draft already holds stay usable even when the slot is otherwise full.
  const held = new Set((existing?.reservedSlots ?? []).map(String));
  const slots = await SlotGroup.find({ offering: { $in: included.map((e) => e.offering._id) } })
    .sort({ type: 1, groupNumber: 1 })
    .lean();
  const slotsByOffering = new Map();
  for (const s of slots) {
    if (s.assignedCount >= s.maxCapacity && !held.has(String(s._id))) continue;
    const key = String(s.offering);
    slotsByOffering.set(key, [...(slotsByOffering.get(key) ?? []), { ...s, id: s._id }]);
  }

  const week = pickWeek(included, dropped, slotsByOffering);
  const entries = week.courses.map((e) => {
    const entry = { offering: String(e.offering._id) };
    for (const { entry: owner, type, picks } of week.items) {
      if (owner !== e) continue;
      picks.forEach((slot, i) => {
        entry[TYPES[type].fields[i]] = String(slot.id);
      });
    }
    return entry;
  });

  if (!dryRun) await saveDraft(actor, studentId, entries);

  const total = week.courses.reduce((sum, e) => sum + e.hours, 0);
  return {
    saved: !dryRun,
    /** The draft's entries (offering and slot ids), so the editor can show them. */
    entries,
    workflowStatus: AdvisingWorkflowStatus.DRAFT,
    courses: week.courses.map((e) => ({
      courseCode: e.course.code,
      name: e.course.name,
      mandatory: e.mandatory,
      creditHours: e.hours,
      sessions: week.items
        .filter((item) => item.entry === e)
        .map(({ type, picks }) => ({
          type,
          slots: picks.map(({ groupNumber, day, startTime, endTime, room }) => ({ groupNumber, day, startTime, endTime, room })),
        })),
    })),
    dropped,
    hours: { total, allowed, reserve: reserveHours, spare: allowed === null ? null : allowed - total },
    week: weekStats(week.items.flatMap((item) => item.picks)),
  };
};

module.exports = { autoDraft, DEFAULT_RESERVE_HOURS };
