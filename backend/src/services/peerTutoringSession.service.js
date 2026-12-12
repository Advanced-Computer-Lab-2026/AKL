/**
 * @file peerTutoringSession.service.js
 * @description Peer tutoring, part 2: sessions a tutor runs, students joining and leaving them,
 * and the reviews that rank tutors (SchemaPlan.md section 9).
 *
 * Seats are taken with one conditional update, so two students can't both get the last seat, and
 * a review and the tutor's new ranking are saved in one transaction.
 */

const models = require("../models");
const { PeerSessionMode, PeerSessionStatus, PeerTutorOfferStatus, Role } = require("../models/enums");
const AppError = require("../utils/AppError");
const withTransaction = require("../utils/transaction");
const {
  averageRating,
  rankScore,
  requireObjectId,
  sameId,
  toSessionRow,
  toStudent,
} = require("../utils/peerTutoring");
const { STUDENT_FIELDS, inactiveStudentIds } = require("./peerTutoring.service");

const HORIZON_DAYS = 90;
const MINUTE = 60 * 1000;

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const fieldError = (field, message) =>
  new AppError(message, 400, "VALIDATION_ERROR", { fieldErrors: { [field]: [message] } });

const whenText = (date) =>
  new Date(date).toLocaleString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Cairo",
  });

const populateSession = (query) =>
  query
    .populate({ path: "course", select: "code name" })
    .populate({ path: "tutor", select: STUDENT_FIELDS });

/** The first scheduled session the student hosts or attends that overlaps the given time. */
const findClash = (studentId, startsAt, endsAt, excludeId) =>
  models.PeerTutoringSession.findOne({
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    status: PeerSessionStatus.SCHEDULED,
    startsAt: { $lt: endsAt },
    endsAt: { $gt: startsAt },
    $or: [{ tutor: studentId }, { "attendees.student": studentId }],
  })
    .select("title startsAt")
    .lean();

const clashError = (clash) =>
  new AppError(
    `This overlaps "${clash.title}" on ${whenText(clash.startsAt)}.`,
    409,
    "SESSION_CLASH",
  );

const loadSession = async (sessionId) => {
  requireObjectId(sessionId, "Session", "INVALID_SESSION_ID");
  const session = await models.PeerTutoringSession.findById(sessionId).lean();
  if (!session) throw new AppError("Session not found.", 404, "SESSION_NOT_FOUND");
  return session;
};

/** Why a change to a session no longer in the right state was refused. */
const assertOpen = (session, now = new Date()) => {
  if (session.status === PeerSessionStatus.CANCELLED) {
    throw new AppError("This session was cancelled.", 409, "SESSION_CANCELLED");
  }
  if (session.startsAt <= now) {
    throw new AppError("This session has already started.", 409, "SESSION_STARTED");
  }
};

const assertOnlineLink = (mode, location) => {
  if (mode !== PeerSessionMode.ONLINE) return;
  let url = null;
  try {
    url = new URL(location);
  } catch {
    url = null;
  }
  if (url?.protocol !== "https:") {
    throw fieldError("location", "An online session needs a meeting link starting with https://");
  }
};

/** POST /sessions: the tutor schedules a session for one of their approved, active offers. */
const createSession = async (user, body) => {
  const offer = await models.PeerTutorOffer.findOne({ _id: body.offerId, tutor: user._id }).lean();
  if (!offer) throw new AppError("Tutor offer not found.", 404, "OFFER_NOT_FOUND");
  if (offer.status === PeerTutorOfferStatus.PENDING || offer.status === PeerTutorOfferStatus.REJECTED) {
    throw new AppError(
      "A coordinator has to approve you for this course before you schedule sessions.",
      409,
      "OFFER_NOT_APPROVED",
    );
  }
  if (offer.status !== PeerTutorOfferStatus.ACTIVE) {
    throw new AppError("This course is paused. Resume it to schedule sessions.", 409, "OFFER_PAUSED");
  }
  const now = new Date();
  const startsAt = new Date(body.startsAt);
  const endsAt = new Date(startsAt.getTime() + body.durationMinutes * MINUTE);
  if (startsAt <= now) throw fieldError("startsAt", "Choose a time in the future.");
  if (startsAt > new Date(now.getTime() + HORIZON_DAYS * 24 * 60 * MINUTE)) {
    throw fieldError("startsAt", `Choose a time within the next ${HORIZON_DAYS} days.`);
  }
  const clash = await findClash(user._id, startsAt, endsAt);
  if (clash) throw clashError(clash);

  const session = await models.PeerTutoringSession.create({
    offer: offer._id,
    tutor: user._id,
    course: offer.course,
    title: body.title,
    description: body.description,
    startsAt,
    endsAt,
    mode: body.mode,
    location: body.location,
    capacity: body.capacity,
  });
  return getSession(user, session._id);
};

/** GET /sessions: upcoming sessions of other students' tutoring that can still be joined. */
const listOpenSessions = async (user, { course, q, page, limit }) => {
  const filter = {
    status: PeerSessionStatus.SCHEDULED,
    startsAt: { $gt: new Date() },
    tutor: { $nin: [user._id, ...(await inactiveStudentIds())] },
    // Sessions the student already joined are listed under their own sessions instead.
    "attendees.student": { $ne: user._id },
  };
  if (course) filter.course = course;
  if (q) {
    const pattern = new RegExp(escapeRegex(q), "i");
    const loose = new RegExp([...q.replace(/\s+/g, "")].map(escapeRegex).join("\\s*"), "i");
    const [courseIds, tutorIds] = await Promise.all([
      models.Course.distinct("_id", { $or: [{ code: loose }, { name: pattern }] }),
      models.User.distinct("_id", { role: Role.STUDENT, fullName: pattern }),
    ]);
    filter.$or = [{ title: pattern }, { course: { $in: courseIds } }, { tutor: { $in: tutorIds } }];
  }
  const [total, sessions] = await Promise.all([
    models.PeerTutoringSession.countDocuments(filter),
    populateSession(
      models.PeerTutoringSession.find(filter)
        .sort({ startsAt: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit),
    ).lean(),
  ]);
  return { data: sessions.map((s) => toSessionRow(s, user)), meta: { page, limit, total } };
};

/** Average stars and count per session, for the tutor's own past sessions. */
const reviewSummaries = async (sessionIds) => {
  if (!sessionIds.length) return new Map();
  const rows = await models.PeerTutoringReview.aggregate([
    { $match: { session: { $in: sessionIds } } },
    { $group: { _id: "$session", count: { $sum: 1 }, sum: { $sum: "$rating" } } },
  ]);
  return new Map(
    rows.map((row) => [String(row._id), { count: row.count, average: averageRating(row.count, row.sum) }]),
  );
};

/**
 * GET /sessions/mine: sessions the student hosts or joined. `upcoming` hasn't ended yet (cancelled
 * ones stay so the student sees the cancellation); `past` is the latest 50, with their reviews.
 */
const listMySessions = async (user) => {
  const now = new Date();
  const mine = { $or: [{ tutor: user._id }, { "attendees.student": user._id }] };
  const [upcoming, past] = await Promise.all([
    populateSession(
      models.PeerTutoringSession.find({ ...mine, endsAt: { $gt: now } }).sort({ startsAt: 1 }).limit(100),
    ).lean(),
    populateSession(
      models.PeerTutoringSession.find({ ...mine, endsAt: { $lte: now } }).sort({ startsAt: -1 }).limit(50),
    ).lean(),
  ]);
  const pastIds = past.map((s) => s._id);
  const [myReviews, summaries] = await Promise.all([
    models.PeerTutoringReview.find({ reviewer: user._id, session: { $in: pastIds } })
      .select("session rating comment")
      .lean(),
    reviewSummaries(past.filter((s) => sameId(s.tutor, user._id)).map((s) => s._id)),
  ]);
  const reviewBySession = new Map(myReviews.map((r) => [String(r.session), r]));
  const withRole = (session) => {
    const row = toSessionRow(session, user);
    return { ...row, role: row.isMine ? "HOST" : "ATTENDEE" };
  };
  return {
    upcoming: upcoming.map(withRole),
    past: past.map((session) => {
      const row = withRole(session);
      const review = reviewBySession.get(row.id);
      return {
        ...row,
        myReview: review ? { rating: review.rating, comment: review.comment } : null,
        canReview: row.role === "ATTENDEE" && row.status === PeerSessionStatus.SCHEDULED,
        reviewSummary: row.role === "HOST" ? (summaries.get(row.id) ?? { count: 0, average: null }) : null,
      };
    }),
  };
};

/**
 * GET /sessions/:sessionId. The tutor also gets the attendee list with emails; an attendee gets
 * the tutor's email. Everyone else sees neither.
 */
const getSession = async (user, sessionId) => {
  requireObjectId(sessionId, "Session", "INVALID_SESSION_ID");
  const session = await models.PeerTutoringSession.findById(sessionId)
    .populate({ path: "course", select: "code name" })
    .populate({ path: "tutor", select: `${STUDENT_FIELDS} email` })
    .populate({ path: "attendees.student", select: `${STUDENT_FIELDS} email` })
    .lean();
  if (!session || (!session.tutor?.isActive && !sameId(session.tutor, user._id))) {
    throw new AppError("Session not found.", 404, "SESSION_NOT_FOUND");
  }
  const row = toSessionRow(session, user);
  const [summary, myReview] = await Promise.all([
    reviewSummaries([session._id]),
    models.PeerTutoringReview.findOne({ session: session._id, reviewer: user._id })
      .select("rating comment")
      .lean(),
  ]);
  return {
    ...row,
    tutorEmail: row.isMine || row.isJoined ? session.tutor.email : null,
    attendees: row.isMine
      ? session.attendees.map((a) => ({ ...toStudent(a.student), email: a.student?.email, joinedAt: a.joinedAt }))
      : null,
    reviewSummary: summary.get(row.id) ?? { count: 0, average: null },
    myReview: myReview ? { rating: myReview.rating, comment: myReview.comment } : null,
    canReview: row.isJoined && row.phase === "ENDED",
  };
};

/** PATCH /sessions/:sessionId: details and seats of a session that hasn't started. */
const updateSession = async (user, sessionId, body) => {
  const session = await loadSession(sessionId);
  if (!sameId(session.tutor, user._id)) {
    throw new AppError("Only the tutor can change this session.", 403, "NOT_SESSION_TUTOR");
  }
  assertOpen(session);
  assertOnlineLink(body.mode ?? session.mode, body.location ?? session.location);
  const filter = {
    _id: session._id,
    status: PeerSessionStatus.SCHEDULED,
    startsAt: { $gt: new Date() },
  };
  if (body.capacity !== undefined) {
    filter.$expr = { $lte: [{ $size: "$attendees" }, body.capacity] };
  }
  const updated = await models.PeerTutoringSession.findOneAndUpdate(
    filter,
    { $set: body },
    { runValidators: true },
  );
  if (!updated) {
    const fresh = await loadSession(sessionId);
    assertOpen(fresh);
    throw new AppError(
      `${fresh.attendees.length} students have joined, so keep at least ${fresh.attendees.length} seats.`,
      409,
      "CAPACITY_TOO_LOW",
    );
  }
  return getSession(user, sessionId);
};

/** POST /sessions/:sessionId/cancel: the tutor calls off a session that hasn't started. */
const cancelSession = async (user, sessionId, { reason }) => {
  const session = await loadSession(sessionId);
  if (!sameId(session.tutor, user._id)) {
    throw new AppError("Only the tutor can cancel this session.", 403, "NOT_SESSION_TUTOR");
  }
  const updated = await models.PeerTutoringSession.findOneAndUpdate(
    { _id: session._id, status: PeerSessionStatus.SCHEDULED, startsAt: { $gt: new Date() } },
    { $set: { status: PeerSessionStatus.CANCELLED, cancelledAt: new Date(), cancelReason: reason || undefined } },
  );
  if (!updated) assertOpen(await loadSession(sessionId));
  return getSession(user, sessionId);
};

/** POST /sessions/:sessionId/join: takes a seat, if one is left and nothing overlaps. */
const joinSession = async (user, sessionId) => {
  const session = await loadSession(sessionId);
  if (sameId(session.tutor, user._id)) {
    throw new AppError("You can't join your own session.", 409, "OWN_SESSION");
  }
  assertOpen(session);
  if (session.attendees.some((a) => sameId(a.student, user._id))) {
    throw new AppError("You already joined this session.", 409, "ALREADY_JOINED");
  }
  const tutor = await models.User.findById(session.tutor).select("isActive").lean();
  if (!tutor?.isActive) throw new AppError("Session not found.", 404, "SESSION_NOT_FOUND");
  const clash = await findClash(user._id, session.startsAt, session.endsAt, session._id);
  if (clash) throw clashError(clash);

  const updated = await models.PeerTutoringSession.findOneAndUpdate(
    {
      _id: session._id,
      status: PeerSessionStatus.SCHEDULED,
      startsAt: { $gt: new Date() },
      "attendees.student": { $ne: user._id },
      $expr: { $lt: [{ $size: "$attendees" }, "$capacity"] },
    },
    { $push: { attendees: { student: user._id, joinedAt: new Date() } } },
  );
  if (!updated) {
    const fresh = await loadSession(sessionId);
    assertOpen(fresh);
    if (fresh.attendees.some((a) => sameId(a.student, user._id))) {
      throw new AppError("You already joined this session.", 409, "ALREADY_JOINED");
    }
    throw new AppError("This session is full.", 409, "SESSION_FULL");
  }
  // Joining again brings back a session chat they left or deleted earlier.
  await models.Conversation.updateOne(
    { type: "PEER_SESSION", session: session._id, "members.user": user._id },
    { $set: { "members.$.state": "ACTIVE", "members.$.stateChangedAt": new Date() } },
  );
  return getSession(user, sessionId);
};

/** DELETE /sessions/:sessionId/join: gives the seat back before the session starts. */
const leaveSession = async (user, sessionId) => {
  const session = await loadSession(sessionId);
  if (!session.attendees.some((a) => sameId(a.student, user._id))) {
    throw new AppError("You haven't joined this session.", 409, "NOT_JOINED");
  }
  assertOpen(session);
  const updated = await models.PeerTutoringSession.findOneAndUpdate(
    { _id: session._id, status: PeerSessionStatus.SCHEDULED, startsAt: { $gt: new Date() } },
    { $pull: { attendees: { student: user._id } } },
  );
  if (!updated) assertOpen(await loadSession(sessionId));
  return getSession(user, sessionId);
};

/**
 * PUT /sessions/:sessionId/review: an attendee rates a session that took place, once (saving again
 * changes their rating). The tutor's ranking is recalculated from all their reviews in the same
 * transaction, so it never drifts from the reviews.
 */
const reviewSession = async (user, sessionId, { rating, comment }) => {
  requireObjectId(sessionId, "Session", "INVALID_SESSION_ID");
  await withTransaction(async (tx) => {
    const session = await models.PeerTutoringSession.findById(sessionId).session(tx).lean();
    if (!session) throw new AppError("Session not found.", 404, "SESSION_NOT_FOUND");
    if (!session.attendees.some((a) => sameId(a.student, user._id))) {
      throw new AppError("Only students who joined this session can rate it.", 403, "NOT_AN_ATTENDEE");
    }
    if (session.status === PeerSessionStatus.CANCELLED) {
      throw new AppError("This session was cancelled.", 409, "SESSION_CANCELLED");
    }
    if (session.endsAt > new Date()) {
      throw new AppError("You can rate this session once it has ended.", 409, "SESSION_NOT_OVER");
    }
    await models.PeerTutoringReview.findOneAndUpdate(
      { session: session._id, reviewer: user._id },
      {
        $set: { rating, comment },
        $setOnInsert: { offer: session.offer, tutor: session.tutor, course: session.course },
      },
      { upsert: true, runValidators: true, session: tx },
    );
    const [totals] = await models.PeerTutoringReview.aggregate([
      { $match: { offer: session.offer } },
      { $group: { _id: null, count: { $sum: 1 }, sum: { $sum: "$rating" } } },
    ]).session(tx);
    const count = totals?.count ?? 0;
    const sum = totals?.sum ?? 0;
    await models.PeerTutorOffer.updateOne(
      { _id: session.offer },
      { $set: { ratingCount: count, ratingSum: sum, ratingScore: rankScore(count, sum) } },
      { session: tx },
    );
  });
  return getSession(user, sessionId);
};

module.exports = {
  HORIZON_DAYS,
  createSession,
  listOpenSessions,
  listMySessions,
  getSession,
  updateSession,
  cancelSession,
  joinSession,
  leaveSession,
  reviewSession,
};
