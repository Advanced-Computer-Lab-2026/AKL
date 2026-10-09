/**
 * @file schedulingPreference.service.js
 * @description Req 57: an ADVISING student submits or updates their
 * scheduling preferences for the current term, before the term's advising
 * deadline. SchemaPlan.md decision log row 43: `schedulingPreferences` with
 * ranked `items`, one document per { student, term }.
 *
 * Preferences are advisory only (read by whoever builds the advising draft
 * schedule, Reqs 76-78) and never override mandatory courses, prerequisites,
 * published offerings, capacity, timetable-clash rules, credit-hour limits or
 * approved extra-hour rules. Nothing here enforces any of those; this service
 * only records what the student asked for.
 */

const { AcademicTerm, Course, SchedulingPreference } = require("../models");
const { PreferenceKind } = require("../models/enums");
const AppError = require("../utils/AppError");
const { formatItem } = require("./schedulingPreferenceView.service");

/**
 * The term in progress right now (SchemaPlan.md: termStart <= now <= termEnd),
 * including its advisingDeadline. A local copy of the same "current term"
 * query used elsewhere (e.g. term.service.js), since this is the only place
 * that also needs advisingDeadline.
 *
 * @returns {Promise<Object|null>}
 */
const getCurrentTerm = async () =>
  AcademicTerm.findOne({
    termStart: { $lte: new Date() },
    termEnd: { $gte: new Date() },
  })
    .sort({ termStart: -1 })
    .select("academicYear season advisingDeadline")
    .lean();

/** @returns {AppError} 400: nothing to submit preferences for right now. */
const noCurrentTerm = () =>
  new AppError("There is no current academic term.", 400, "NO_CURRENT_TERM");

/** @returns {AppError} 403: the term's advising window has closed. */
const deadlinePassed = () =>
  new AppError(
    "The advising deadline for this term has passed.",
    403,
    "ADVISING_DEADLINE_PASSED",
  );

/** @returns {AppError} 400: a PREFERRED_GROUP item points at a course that doesn't exist. */
const courseNotFound = () =>
  new AppError(
    "One or more preferred courses were not found.",
    400,
    "COURSE_NOT_FOUND",
  );

/**
 * The current term, only if its advising deadline hasn't passed yet.
 * @returns {Promise<Object>} The term.
 * @throws {AppError} 400 with no current term, 403 past the deadline.
 */
const requireOpenAdvisingWindow = async () => {
  const term = await getCurrentTerm();
  if (!term) throw noCurrentTerm();
  if (new Date() > new Date(term.advisingDeadline)) throw deadlinePassed();
  return term;
};

/**
 * Every Course id referenced by a PREFERRED_GROUP item must exist. Checked as
 * a single query so one bad id anywhere in the list fails the whole submission.
 * @param {Array<Object>} items - Validated PreferenceItem bodies.
 */
const assertGroupCoursesExist = async (items) => {
  const courseIds = [
    ...new Set(
      items
        .filter((item) => item.kind === PreferenceKind.PREFERRED_GROUP)
        .map((item) => String(item.course)),
    ),
  ];
  if (courseIds.length === 0) return;

  const found = await Course.find({ _id: { $in: courseIds } })
    .select("_id")
    .lean();
  if (found.length !== courseIds.length) throw courseNotFound();
};

/**
 * @param {Object} doc - Lean SchedulingPreference document.
 * @returns {Object} The public shape: items, note, submittedAt, updatedAt.
 */
const toResponse = (doc) => ({
  items: doc.items.map(({ _id, ...item }) => item),
  note: doc.note ?? null,
  submittedAt: doc.submittedAt,
  updatedAt: doc.updatedAt,
});

/**
 * Submits (first time) or updates (every time after) one ADVISING student's
 * scheduling preferences for the current term. `items` always REPLACES the
 * previous set; omitting `note` clears it. `submittedAt` is set once, on the
 * first submission, and never changes after.
 *
 * @param {import("mongoose").Types.ObjectId|string} studentId - From the JWT, never from the request.
 * @param {{ items: Array<Object>, note?: string }} body - Validated request body.
 * @returns {Promise<Object>} `{ items, note, submittedAt, updatedAt }`
 * @throws {AppError} 400 no current term / bad course id, 403 past the advising deadline.
 */
const submitPreferences = async (studentId, { items, note }) => {
  const term = await requireOpenAdvisingWindow();
  await assertGroupCoursesExist(items);

  const existing = await SchedulingPreference.exists({
    student: studentId,
    term: term._id,
  });

  const update = { $set: { items } };
  if (note !== undefined) update.$set.note = note;
  else update.$unset = { note: "" };
  if (!existing) update.$set.submittedAt = new Date();

  await SchedulingPreference.updateOne(
    { student: studentId, term: term._id },
    update,
    { upsert: true, runValidators: true },
  );

  const saved = await SchedulingPreference.findOne({
    student: studentId,
    term: term._id,
  })
    .select("items note submittedAt updatedAt")
    .lean();

  return toResponse(saved);
};

/**
 * The logged-in advising student's own preferences for the current term, so
 * the form can show what they saved and whether they can still change it.
 * Items are formatted like the staff view (schedulingPreferenceView.service.js):
 * ranked by priority, with PREFERRED_GROUP courses as { courseId, courseCode, name }.
 *
 * @param {string} studentId - The student's User _id.
 * @returns {Promise<Object>} `{ term, isOpen, preferences }`:
 *   - `term`: `{ academicYear, season, advisingDeadline }`, or null when no term is in progress;
 *   - `isOpen`: true while the advising deadline hasn't passed (submitting is allowed);
 *   - `preferences`: `{ items, note, submittedAt, updatedAt }`, or null before the first submission.
 */
const getMyPreferences = async (studentId) => {
  const term = await getCurrentTerm();
  if (!term) return { term: null, isOpen: false, preferences: null };

  const doc = await SchedulingPreference.findOne({
    student: studentId,
    term: term._id,
  })
    .select("items note submittedAt updatedAt")
    .populate({ path: "items.course", select: "code name" })
    .lean();

  return {
    term: {
      academicYear: term.academicYear,
      season: term.season,
      advisingDeadline: term.advisingDeadline,
    },
    isOpen: new Date() <= new Date(term.advisingDeadline),
    preferences: doc
      ? {
          items: [...doc.items]
            .sort((a, b) => a.priority - b.priority)
            .map(formatItem),
          note: doc.note ?? null,
          submittedAt: doc.submittedAt,
          updatedAt: doc.updatedAt,
        }
      : null,
  };
};

module.exports = { submitPreferences, getMyPreferences };
