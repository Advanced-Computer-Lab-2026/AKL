/**
 * @file courseDetails.service.js
 * @description Req 33: the lecture, tutorial and lab ASSIGNED to a student for
 * one of their registered courses in the current term.
 */

const { Course, SlotGroup } = require("../models");
const { SlotType } = require("../models/enums");
const AppError = require("../utils/AppError");
const { findVisibleCurrentSchedule } = require("./studentCourses.service");

/** Schedule entry slot fields, the slot type each must point to, and the response list. */
const SLOT_FIELDS = Object.freeze([
  { field: "lectureSlot", type: SlotType.LECTURE, list: "lectures" },
  { field: "tutorialSlot", type: SlotType.TUTORIAL, list: "tutorials" },
  { field: "labSlot", type: SlotType.LAB, list: "labs" },
  { field: "lectureSlot2", type: SlotType.LECTURE, list: "lectures" },
  { field: "tutorialSlot2", type: SlotType.TUTORIAL, list: "tutorials" },
  { field: "labSlot2", type: SlotType.LAB, list: "labs" },
]);

/** Same 404 for "no such course" and "not in your visible schedule". */
const courseNotFound = () =>
  new AppError("Course not found.", 404, "COURSE_NOT_FOUND");

/**
 * Why a referenced slot can't be shown, or null when it's fine. A valid
 * lectureSlot is a LECTURE group of the entry's offering in the schedule's term
 * (and likewise for tutorials and labs).
 */
const slotProblem = (slot, expectedType, entry, termId) => {
  if (!slot) return "slot group not found";
  if (slot.type !== expectedType) return `type is ${slot.type}, expected ${expectedType}`;
  if (String(slot.offering) !== String(entry.offering)) return "belongs to another offering";
  if (String(slot.term) !== String(termId)) return "belongs to another term";
  return null;
};

/** Only these fields ever leave the server (no capacity, counts, ids or instructors). */
const toSlot = (slot) => ({
  groupNumber: slot.groupNumber,
  day: slot.day,
  startTime: slot.startTime,
  endTime: slot.endTime,
  room: slot.room,
});

/**
 * @param {Object} params
 * @param {import("mongoose").Types.ObjectId|string} params.studentId - From the JWT, never from the request.
 * @param {string} params.courseId - A validated Course ObjectId.
 * @returns {Promise<Object>} `{ term, course, lectures, tutorials, labs }`
 * @throws {AppError} 404 when the course isn't in the student's visible current schedule.
 */
const getCourseDetails = async ({ studentId, courseId }) => {
  const { term, schedule, isVisible } =
    await findVisibleCurrentSchedule(studentId);
  if (!term || !isVisible) throw courseNotFound();

  // Same rule as Req 32: if a course appears twice, the first entry wins.
  const entry = (schedule.entries ?? []).find(
    (candidate) => String(candidate.course) === String(courseId),
  );
  if (!entry) throw courseNotFound();

  const slotIds = SLOT_FIELDS.map(({ field }) => entry[field]).filter(Boolean);

  const [course, slots] = await Promise.all([
    Course.findById(entry.course).select("code name lectureHours tutorialHours labHours").lean(),
    slotIds.length
      ? SlotGroup.find({ _id: { $in: slotIds } })
          .select("type offering term groupNumber day startTime endTime room")
          .lean()
      : [],
  ]);

  // A dangling course reference is skipped in the Req 32 list, so it can't be opened either.
  if (!course) throw courseNotFound();

  const slotsById = new Map(slots.map((slot) => [String(slot._id), slot]));
  const termId = schedule.term ?? term._id;
  const assigned = { lectures: [], tutorials: [], labs: [] };

  for (const { field, type, list } of SLOT_FIELDS) {
    const slotId = entry[field];
    if (!slotId) continue;

    const slot = slotsById.get(String(slotId));
    const problem = slotProblem(slot, type, entry, termId);
    if (problem) {
      console.warn(
        `[courseDetails] Skipping ${field} ${slotId} (student ${studentId}, course ${courseId}): ${problem}`,
      );
      continue;
    }

    assigned[list].push(toSlot(slot));
  }

  return {
    term: { academicYear: term.academicYear, season: term.season },
    course: {
      courseId: String(course._id),
      courseCode: course.code,
      name: course.name,
      creditHours: (course.lectureHours ?? 0) + (course.tutorialHours ?? 0) + (course.labHours ?? 0),
    },
    ...assigned,
  };
};

module.exports = { getCourseDetails };
