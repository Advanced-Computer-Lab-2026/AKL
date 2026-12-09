/**
 * @file studyPartner.service.js
 * @description Peer tutoring, part 3: one-to-one study partners (SchemaPlan.md section 9). Two
 * students pair up so each explains a course they are strong in (one of their tutor offers) to the
 * other. A pair has at most one pending or accepted partnership at a time.
 */

const models = require("../models");
const { PeerTutorOfferStatus, Role, StudyPartnerStatus } = require("../models/enums");
const AppError = require("../utils/AppError");
const { pairKey, requireObjectId, sameId, toCourse, toStudent } = require("../utils/peerTutoring");
const { STUDENT_FIELDS, inactiveStudentIds } = require("./peerTutoring.service");

const MAX_PENDING_OUTGOING = 10;
const MAX_MATCHES = 30;

/** Active offers' courses per tutor: Map tutorId -> Map courseId -> course. */
const strengthsOf = async (tutorIds) => {
  const offers = await models.PeerTutorOffer.find({
    tutor: { $in: tutorIds },
    status: PeerTutorOfferStatus.ACTIVE,
  })
    .select("tutor course")
    .populate({ path: "course", select: "code name" })
    .lean();
  const byTutor = new Map();
  for (const offer of offers) {
    if (!offer.course) continue;
    const courses = byTutor.get(String(offer.tutor)) ?? new Map();
    courses.set(String(offer.course._id), offer.course);
    byTutor.set(String(offer.tutor), courses);
  }
  return byTutor;
};

/** A partnership as `me` sees it; the partner's email only once both agreed. */
const toPartnership = (request, me) => {
  const isOutgoing = sameId(request.requester, me._id);
  const partner = isOutgoing ? request.recipient : request.requester;
  return {
    id: String(request._id),
    status: request.status,
    direction: isOutgoing ? "OUTGOING" : "INCOMING",
    partner: {
      ...toStudent(partner),
      email: request.status === StudyPartnerStatus.ACCEPTED ? partner?.email ?? null : null,
    },
    youExplain: toCourse(isOutgoing ? request.offeredCourse : request.wantedCourse),
    theyExplain: toCourse(isOutgoing ? request.wantedCourse : request.offeredCourse),
    message: request.message,
    createdAt: request.createdAt,
    respondedAt: request.respondedAt ?? null,
    endedAt: request.endedAt ?? null,
  };
};

const populateRequest = (query) =>
  query
    .populate({ path: "requester", select: `${STUDENT_FIELDS} email` })
    .populate({ path: "recipient", select: `${STUDENT_FIELDS} email` })
    .populate({ path: "offeredCourse", select: "code name" })
    .populate({ path: "wantedCourse", select: "code name" });

/**
 * Students who can explain something the student wants help in. Those the student can help back
 * come first: that is a real two-way partnership.
 */
const findMatches = async (user, seekingIds, myStrengths, openByPartner) => {
  if (!seekingIds.length) return [];
  const inactive = await inactiveStudentIds();
  const tutorIds = await models.PeerTutorOffer.distinct("tutor", {
    course: { $in: seekingIds },
    status: PeerTutorOfferStatus.ACTIVE,
    tutor: { $nin: [user._id, ...inactive] },
  });
  const profiles = await models.PeerTutoringProfile.find({
    student: { $in: tutorIds },
    isPartnerVisible: true,
  })
    .populate({ path: "student", select: STUDENT_FIELDS })
    .populate({ path: "seekingCourses", select: "code name" })
    .lean();
  const strengths = await strengthsOf(profiles.map((p) => p.student?._id).filter(Boolean));
  const wanted = new Set(seekingIds.map(String));

  return profiles
    .filter((profile) => profile.student?.isActive)
    .map((profile) => {
      const theirs = [...(strengths.get(String(profile.student._id))?.values() ?? [])];
      const canHelpYou = theirs.filter((course) => wanted.has(String(course._id)));
      const youCanHelp = profile.seekingCourses.filter((course) => myStrengths.has(String(course._id)));
      const open = openByPartner.get(String(profile.student._id));
      return {
        student: toStudent(profile.student),
        bio: profile.bio,
        canHelpYou: canHelpYou.map(toCourse),
        youCanHelp: youCanHelp.map(toCourse),
        isMutual: youCanHelp.length > 0,
        openRequest: open ? { id: String(open._id), status: open.status } : null,
      };
    })
    .filter((match) => match.canHelpYou.length > 0)
    .sort(
      (a, b) =>
        Number(b.isMutual) - Number(a.isMutual) ||
        b.canHelpYou.length + b.youCanHelp.length - (a.canHelpYou.length + a.youCanHelp.length) ||
        a.student.fullName.localeCompare(b.student.fullName),
    )
    .slice(0, MAX_MATCHES);
};

/**
 * GET /partners: the student's strengths and wishes, suggested partners, requests both ways,
 * current partners and the latest closed partnerships.
 */
const getPartners = async (user) => {
  const [profile, strengths, requests] = await Promise.all([
    models.PeerTutoringProfile.findOne({ student: user._id })
      .populate({ path: "seekingCourses", select: "code name" })
      .lean(),
    strengthsOf([user._id]),
    populateRequest(
      models.StudyPartnerRequest.find({ $or: [{ requester: user._id }, { recipient: user._id }] })
        .sort({ updatedAt: -1 })
        .limit(100),
    ).lean(),
  ]);
  const myStrengths = strengths.get(String(user._id)) ?? new Map();
  const seeking = profile?.seekingCourses ?? [];
  const openByPartner = new Map(
    requests
      .filter((r) => r.isOpen)
      .map((r) => [String((sameId(r.requester, user._id) ? r.recipient : r.requester)?._id), r]),
  );
  const rows = requests.map((r) => toPartnership(r, user));
  const is = (status) => (row) => row.status === status;

  return {
    isPartnerVisible: profile?.isPartnerVisible ?? false,
    strengths: [...myStrengths.values()].map(toCourse),
    seeking: seeking.map(toCourse),
    matches: await findMatches(user, seeking.map((c) => c._id), myStrengths, openByPartner),
    incoming: rows.filter((r) => r.direction === "INCOMING" && r.status === StudyPartnerStatus.PENDING),
    outgoing: rows.filter((r) => r.direction === "OUTGOING" && r.status === StudyPartnerStatus.PENDING),
    active: rows.filter(is(StudyPartnerStatus.ACCEPTED)),
    history: rows
      .filter((r) => r.status !== StudyPartnerStatus.PENDING && r.status !== StudyPartnerStatus.ACCEPTED)
      .slice(0, 20),
  };
};

const loadPartnership = async (user, requestId) => {
  requireObjectId(requestId, "Partner request", "INVALID_REQUEST_ID");
  const request = await populateRequest(models.StudyPartnerRequest.findById(requestId)).lean();
  if (!request || (!sameId(request.requester, user._id) && !sameId(request.recipient, user._id))) {
    throw new AppError("Partner request not found.", 404, "REQUEST_NOT_FOUND");
  }
  return request;
};

/** POST /partners/requests: ask a student to be study partners. */
const createRequest = async (user, body) => {
  if (body.recipientId === String(user._id)) {
    throw new AppError("You can't partner with yourself.", 400, "VALIDATION_ERROR");
  }
  const [recipient, profile, strengths, pending] = await Promise.all([
    models.User.findOne({ _id: body.recipientId, role: Role.STUDENT, isActive: true }).select("_id").lean(),
    models.PeerTutoringProfile.findOne({ student: body.recipientId }).select("isPartnerVisible").lean(),
    strengthsOf([user._id, body.recipientId]),
    models.StudyPartnerRequest.countDocuments({ requester: user._id, status: StudyPartnerStatus.PENDING }),
  ]);
  if (!recipient || !profile?.isPartnerVisible) {
    throw new AppError("This student isn't looking for a study partner.", 404, "PARTNER_NOT_AVAILABLE");
  }
  if (!strengths.get(String(user._id))?.has(body.offeredCourseId)) {
    throw new AppError("Offer a course you tutor (add it under Teaching first).", 409, "NOT_YOUR_STRENGTH");
  }
  if (!strengths.get(body.recipientId)?.has(body.wantedCourseId)) {
    throw new AppError("This student doesn't tutor that course.", 409, "NOT_THEIR_STRENGTH");
  }
  if (pending >= MAX_PENDING_OUTGOING) {
    throw new AppError(
      `You have ${MAX_PENDING_OUTGOING} requests waiting for an answer. Cancel one first.`,
      409,
      "TOO_MANY_REQUESTS",
    );
  }
  let request;
  try {
    request = await models.StudyPartnerRequest.create({
      requester: user._id,
      recipient: body.recipientId,
      pairKey: pairKey(user._id, body.recipientId),
      offeredCourse: body.offeredCourseId,
      wantedCourse: body.wantedCourseId,
      message: body.message,
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(
        "You two already have a request or partnership open.",
        409,
        "PARTNER_REQUEST_EXISTS",
      );
    }
    throw error;
  }
  return toPartnership(await loadPartnership(user, request._id), user);
};

/** Moves a partnership from one status to another, if it is still in `from`, by `who`. */
const transition = async (user, requestId, { who, from, to, extra = {} }) => {
  const request = await loadPartnership(user, requestId);
  if (!sameId(request[who], user._id)) {
    throw new AppError("You can't do this to this request.", 403, "FORBIDDEN");
  }
  const updated = await models.StudyPartnerRequest.findOneAndUpdate(
    { _id: request._id, status: from },
    { $set: { status: to, isOpen: to === StudyPartnerStatus.ACCEPTED, ...extra } },
  );
  if (!updated) {
    throw new AppError("This request was already answered or closed.", 409, "REQUEST_ALREADY_CLOSED");
  }
  return toPartnership(await loadPartnership(user, requestId), user);
};

/** POST /partners/requests/:requestId/respond: the recipient accepts or declines. */
const respond = (user, requestId, { decision }) =>
  transition(user, requestId, {
    who: "recipient",
    from: StudyPartnerStatus.PENDING,
    to: decision,
    extra: { respondedAt: new Date() },
  });

/** POST /partners/requests/:requestId/cancel: the requester takes back a pending request. */
const cancel = (user, requestId) =>
  transition(user, requestId, {
    who: "requester",
    from: StudyPartnerStatus.PENDING,
    to: StudyPartnerStatus.CANCELLED,
  });

/** POST /partners/requests/:requestId/end: either partner ends an accepted partnership. */
const end = async (user, requestId) => {
  const request = await loadPartnership(user, requestId);
  const who = sameId(request.requester, user._id) ? "requester" : "recipient";
  return transition(user, requestId, {
    who,
    from: StudyPartnerStatus.ACCEPTED,
    to: StudyPartnerStatus.ENDED,
    extra: { endedAt: new Date(), endedBy: user._id },
  });
};

module.exports = {
  MAX_PENDING_OUTGOING,
  getPartners,
  createRequest,
  respond,
  cancel,
  end,
};
