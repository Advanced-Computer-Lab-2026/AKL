/**
 * @file schedulingPreferenceView.service.js
 * @description An advisor or coordinator viewing an advising student's
 * submitted scheduling preferences for the current term, while creating or
 * updating that student's draft schedule (Reqs 76-78). SchemaPlan.md decision
 * log row 44: read only (`items`, `priority`, `updatedAt`).
 *
 * Read-only: satisfying a preference, and preserving every academic and
 * scheduling rule (mandatory courses, prerequisites, published offerings,
 * capacity, timetable clashes, credit-hour limits, approved extra hours),
 * happens in the draft-schedule builder, not here. A student with no
 * submission simply gets `preferences: null`, never an error, so building
 * their schedule is never blocked by this read.
 */

const { AcademicTerm, SchedulingPreference } = require("../models");
const { PreferenceKind } = require("../models/enums");
const { findAdvisingStudent } = require("./academicHistory.service");

/**
 * The term in progress right now (termStart <= now <= termEnd). A local copy
 * of the same "current term" query used elsewhere (e.g. term.service.js,
 * schedulingPreference.service.js) — this file only needs academicYear/season.
 *
 * @returns {Promise<Object|null>}
 */
const getCurrentTerm = async () =>
  AcademicTerm.findOne({
    termStart: { $lte: new Date() },
    termEnd: { $gte: new Date() },
  })
    .sort({ termStart: -1 })
    .select("academicYear season")
    .lean();

const toTermSummary = (term) =>
  term ? { academicYear: term.academicYear, season: term.season } : null;

/**
 * Also used by schedulingPreference.service.js, so the student's own view
 * (GET /me/scheduling-preferences) formats items exactly like this one.
 *
 * @param {Object} item - One embedded PreferenceItem (lean; items.course populated).
 * @returns {Object} Only the fields that item's `kind` uses.
 */
const formatItem = (item) => {
  const base = { kind: item.kind, priority: item.priority };
  switch (item.kind) {
    case PreferenceKind.PREFERRED_DAY:
    case PreferenceKind.AVOIDED_DAY:
    case PreferenceKind.DESIRED_DAY_OFF:
      return { ...base, day: item.day };
    case PreferenceKind.PREFERRED_TIME_RANGE:
    case PreferenceKind.AVOIDED_TIME_RANGE:
      return { ...base, day: item.day ?? null, startTime: item.startTime, endTime: item.endTime };
    case PreferenceKind.PREFERRED_GROUP:
      return {
        ...base,
        course: item.course
          ? { courseId: String(item.course._id), courseCode: item.course.code, name: item.course.name }
          : null,
        slotType: item.slotType,
        groupNumber: item.groupNumber,
      };
    default:
      return base;
  }
};

/**
 * The advising student's scheduling preferences for the current term, ranked
 * by priority (1 = highest), with the note and last update time. There is at
 * most one SchedulingPreference document per { student, term } and every
 * update replaces it in place (Req 57), so this document already IS the
 * latest submitted state — nothing to merge across submissions.
 *
 * @param {import("mongoose").Types.ObjectId|string} studentId - An ADVISING student's user id.
 * @returns {Promise<Object>} `{ student, term, preferences }`.
 * @throws {AppError} 400 malformed id, 404 when the id isn't an advising student.
 */
const getStudentPreferences = async (studentId) => {
  const user = await findAdvisingStudent(studentId);
  const student = {
    id: String(user._id),
    fullName: user.fullName,
    studentId: user.studentProfile.studentId,
  };

  const term = await getCurrentTerm();
  if (!term) return { student, term: null, preferences: null };

  const doc = await SchedulingPreference.findOne({ student: user._id, term: term._id })
    .select("items note submittedAt updatedAt")
    .populate({ path: "items.course", select: "code name" })
    .lean();

  const preferences = doc
    ? {
        items: [...doc.items]
          .sort((a, b) => a.priority - b.priority)
          .map(formatItem),
        note: doc.note ?? null,
        submittedAt: doc.submittedAt,
        updatedAt: doc.updatedAt,
      }
    : null;

  return { student, term: toTermSummary(term), preferences };
};

module.exports = { getStudentPreferences, formatItem };
