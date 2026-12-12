/**
 * @file peerTutoring.js
 * @description Pure helpers for peer tutoring: the tutor ranking, study-partner pair keys and the
 * shapes the API returns. No database access, so they are easy to test.
 */

const { mongoose } = require("../models/modelUtils");
const { PeerSessionMode, PeerSessionStatus } = require("../models/enums");
const AppError = require("./AppError");

/**
 * Tutors are ranked by a Bayesian average: every tutor starts with RANK_PRIOR_WEIGHT imaginary
 * reviews of RANK_PRIOR_MEAN stars. One 5-star review can't put a new tutor above a tutor with
 * twenty 4.8-star reviews, and a tutor with no reviews sits in the middle, not at the bottom.
 */
const RANK_PRIOR_MEAN = 3.5;
const RANK_PRIOR_WEIGHT = 3;

/** The ranking score for a tutor with `count` reviews whose stars add up to `sum`. */
const rankScore = (count, sum) =>
  (RANK_PRIOR_WEIGHT * RANK_PRIOR_MEAN + sum) / (RANK_PRIOR_WEIGHT + count);

/** Average stars, to one decimal, or null with no reviews. */
const averageRating = (count, sum) =>
  count > 0 ? Math.round((sum / count) * 10) / 10 : null;

/** One key per pair of students whichever of them asked, for the one-open-partnership rule. */
const pairKey = (a, b) => [String(a), String(b)].sort().join(":");

/** Two time ranges overlap when each starts before the other ends. */
const overlaps = (aStart, aEnd, bStart, bEnd) =>
  new Date(aStart) < new Date(bEnd) && new Date(bStart) < new Date(aEnd);

/** The grade of the latest sitting (a makeup replaces the regular one), or null. */
const finalGrade = (results = []) => {
  if (!results.length) return null;
  const latest = results.reduce((last, result) =>
    new Date(result.recordedAt ?? 0) >= new Date(last.recordedAt ?? 0) ? result : last,
  );
  return latest.grade ?? null;
};

/** Grades as the transcript shows them: Ap -> A+, Am -> A-. */
const gradeLabel = (grade) =>
  grade ? grade.replace(/p$/, "+").replace(/m$/, "-") : null;

/** Throws a 400 with `code` unless `value` is a valid ObjectId. */
const requireObjectId = (value, label, code) => {
  if (!mongoose.isValidObjectId(value) || !/^[a-f\d]{24}$/i.test(String(value))) {
    throw new AppError(`${label} is not a valid id.`, 400, code);
  }
  return String(value);
};

const toCourse = (course) =>
  course ? { id: String(course._id), code: course.code, name: course.name } : null;

/** What one student sees of another: never the email unless the caller adds it. */
const toStudent = (user) =>
  user
    ? {
        id: String(user._id),
        fullName: user.fullName,
        major: user.studentProfile?.major ?? null,
        semester: user.studentProfile?.currentSemester ?? null,
      }
    : null;

const sameId = (a, b) => a != null && b != null && String(a?._id ?? a) === String(b?._id ?? b);

/** Where a session is in its life: UPCOMING, LIVE, ENDED or CANCELLED. */
const phaseOf = (session, now = new Date()) => {
  if (session.status === PeerSessionStatus.CANCELLED) return "CANCELLED";
  if (now < session.startsAt) return "UPCOMING";
  return now < session.endsAt ? "LIVE" : "ENDED";
};

/** A session as one student sees it. An online link is shown only to its tutor and attendees. */
const toSessionRow = (session, me) => {
  const isMine = sameId(session.tutor, me._id);
  const isJoined = (session.attendees ?? []).some((a) => sameId(a.student, me._id));
  const attendeeCount = session.attendees?.length ?? 0;
  const showLocation = session.mode === PeerSessionMode.IN_PERSON && Boolean(session.location);
  return {
    id: String(session._id),
    offerId: String(session.offer),
    title: session.title,
    description: session.description,
    course: toCourse(session.course),
    tutor: toStudent(session.tutor),
    startsAt: session.startsAt,
    endsAt: session.endsAt,
    durationMinutes: Math.round((session.endsAt - session.startsAt) / 60000),
    mode: session.mode,
    location: showLocation ? session.location : null,
    capacity: session.capacity,
    attendeeCount,
    seatsLeft: Math.max(0, session.capacity - attendeeCount),
    status: session.status,
    phase: phaseOf(session),
    isMine,
    isJoined,
    cancelReason: session.cancelReason ?? null,
  };
};

module.exports = {
  RANK_PRIOR_MEAN,
  RANK_PRIOR_WEIGHT,
  rankScore,
  averageRating,
  pairKey,
  overlaps,
  finalGrade,
  gradeLabel,
  requireObjectId,
  toCourse,
  toStudent,
  sameId,
  phaseOf,
  toSessionRow,
};
