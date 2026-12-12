/**
 * @file peerTutoring.service.js
 * @description Peer tutoring, part 1: the courses a student can tutor or ask about, their peer
 * tutoring profile, their tutor offers (applications a coordinator approves, see
 * peerTutorApplication.service.js), and the ranked list of tutors (SchemaPlan.md section 9).
 * Sessions and reviews are in peerTutoringSession.service.js, study partners in
 * studyPartner.service.js. Only reads the rest of the system (users, courses, enrollments).
 */

const models = require("../models");
const {
  EnrollmentStatus,
  PeerSessionStatus,
  PeerTutorOfferStatus,
  Role,
} = require("../models/enums");
const AppError = require("../utils/AppError");
const {
  averageRating,
  finalGrade,
  gradeLabel,
  requireObjectId,
  toCourse,
  toSessionRow,
  toStudent,
} = require("../utils/peerTutoring");

const MAX_OFFERS = 10;
const RANK_SORT = { ratingScore: -1, ratingCount: -1, createdAt: 1, _id: 1 };
/** Approved offers: the only ones students see and the only ones that get sessions. */
const APPROVED = [PeerTutorOfferStatus.ACTIVE, PeerTutorOfferStatus.PAUSED];
const isApproved = (offer) => APPROVED.includes(offer.status);
const STUDENT_FIELDS = "fullName isActive studentProfile.major studentProfile.currentSemester";

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Matches "csen401" to "CSEN 401": spaces in the search or the code don't matter. */
const looseRegex = (text) =>
  new RegExp([...text.replace(/\s+/g, "")].map(escapeRegex).join("\\s*"), "i");

/** Deactivated students keep their records, but nobody is sent to them for help. */
const inactiveStudentIds = () =>
  models.User.distinct("_id", { role: Role.STUDENT, isActive: false });

/** The available courses the student passed, by id, with their final grade. */
const passedCourses = async (studentId) => {
  const enrollments = await models.CourseEnrollment.find({
    student: studentId,
    status: EnrollmentStatus.PASSED,
  })
    .select("course results")
    .populate({ path: "course", select: "code name recommendedSemester isAvailable" })
    .lean();
  const passed = new Map();
  for (const enrollment of enrollments) {
    if (!enrollment.course?.isAvailable) continue;
    passed.set(String(enrollment.course._id), {
      course: enrollment.course,
      grade: gradeLabel(finalGrade(enrollment.results)),
    });
  }
  return passed;
};

/**
 * Per offer: every session ever (cancelled too), sessions held (ended, with at least one attendee)
 * and scheduled sessions still to come.
 */
const sessionStats = async (offerIds) => {
  if (!offerIds.length) return new Map();
  const now = new Date();
  const scheduled = { $eq: ["$status", PeerSessionStatus.SCHEDULED] };
  const rows = await models.PeerTutoringSession.aggregate([
    { $match: { offer: { $in: offerIds } } },
    {
      $group: {
        _id: "$offer",
        total: { $sum: 1 },
        held: {
          $sum: {
            $cond: [
              { $and: [scheduled, { $lte: ["$endsAt", now] }, { $gt: [{ $size: "$attendees" }, 0] }] },
              1,
              0,
            ],
          },
        },
        upcoming: { $sum: { $cond: [{ $and: [scheduled, { $gt: ["$startsAt", now] }] }, 1, 0] } },
      },
    },
  ]);
  return new Map(rows.map((row) => [String(row._id), row]));
};

/** The final grade of each offer whose tutor chose to show it, keyed by offer id. */
const shownGrades = async (offers) => {
  const shown = offers.filter((offer) => offer.showGrade);
  if (!shown.length) return new Map();
  const enrollments = await models.CourseEnrollment.find({
    status: EnrollmentStatus.PASSED,
    $or: shown.map((offer) => ({ student: offer.tutor._id ?? offer.tutor, course: offer.course._id ?? offer.course })),
  })
    .select("student course results")
    .lean();
  const byPair = new Map(
    enrollments.map((e) => [`${e.student}:${e.course}`, gradeLabel(finalGrade(e.results))]),
  );
  return new Map(
    shown.map((offer) => [
      String(offer._id),
      byPair.get(`${offer.tutor._id ?? offer.tutor}:${offer.course._id ?? offer.course}`) ?? null,
    ]),
  );
};

/** Each offer's place among the active tutors of its course: { rank, of }. */
const courseRanks = async (offers) => {
  const courseIds = [...new Set(offers.map((offer) => String(offer.course._id ?? offer.course)))];
  if (!courseIds.length) return new Map();
  const ranked = await models.PeerTutorOffer.find({
    course: { $in: courseIds },
    status: PeerTutorOfferStatus.ACTIVE,
    tutor: { $nin: await inactiveStudentIds() },
  })
    .select("_id course")
    .sort(RANK_SORT)
    .lean();
  const perCourse = new Map();
  const ranks = new Map();
  for (const offer of ranked) {
    const list = perCourse.get(String(offer.course)) ?? [];
    list.push(String(offer._id));
    perCourse.set(String(offer.course), list);
  }
  for (const list of perCourse.values()) {
    list.forEach((id, index) => ranks.set(id, { rank: index + 1, of: list.length }));
  }
  return ranks;
};

const isMine = (offer, me) => String(offer.tutor._id ?? offer.tutor) === String(me._id);

/** Everything the lists show about offers: stats, shown grades and course ranks. */
const describeOffers = async (offers, me) => {
  const ids = offers.map((offer) => offer._id);
  const [stats, grades, ranks] = await Promise.all([
    sessionStats(ids),
    shownGrades(offers),
    courseRanks(offers),
  ]);
  return offers.map((offer) => {
    const id = String(offer._id);
    const stat = stats.get(id);
    return {
      id,
      course: toCourse(offer.course),
      tutor: toStudent(offer.tutor),
      isMine: isMine(offer, me),
      description: offer.description,
      showGrade: offer.showGrade,
      grade: grades.get(id) ?? null,
      status: offer.status,
      rating: {
        average: averageRating(offer.ratingCount, offer.ratingSum),
        count: offer.ratingCount,
        score: Math.round(offer.ratingScore * 100) / 100,
      },
      sessionsHeld: stat?.held ?? 0,
      upcomingSessions: stat?.upcoming ?? 0,
      /** Only an offer that never had a session can be removed; the rest keep their history. */
      canRemove: (stat?.total ?? 0) === 0,
      courseRank: offer.status === PeerTutorOfferStatus.ACTIVE ? (ranks.get(id) ?? null) : null,
      createdAt: offer.createdAt,
      /** The application and the coordinator's answer: only the tutor sees them. */
      application: isMine(offer, me)
        ? {
            qualifications: offer.qualifications ?? "",
            experience: offer.experience ?? "",
            submittedAt: offer.submittedAt ?? offer.createdAt,
            reviewedAt: offer.reviewedAt ?? null,
            reviewNote: offer.reviewNote ?? "",
          }
        : null,
    };
  });
};

const populateOffer = (query) =>
  query
    .populate({ path: "course", select: "code name" })
    .populate({ path: "tutor", select: STUDENT_FIELDS });

/**
 * GET /courses: what the student can tutor (courses they passed), what they can ask for help in
 * (their major's courses they haven't passed) and which courses have tutors right now.
 */
const listCourseOptions = async (user) => {
  const major = user.studentProfile?.major;
  const [passed, myOffers, majorCourses, inactive] = await Promise.all([
    passedCourses(user._id),
    models.PeerTutorOffer.find({ tutor: user._id }).select("course status").lean(),
    models.Course.find({ isAvailable: true, majors: major })
      .select("code name recommendedSemester")
      .sort({ recommendedSemester: 1, code: 1 })
      .lean(),
    inactiveStudentIds(),
  ]);
  const offered = new Map(myOffers.map((offer) => [String(offer.course), offer]));
  const tutored = await models.PeerTutorOffer.aggregate([
    { $match: { status: PeerTutorOfferStatus.ACTIVE, tutor: { $nin: [user._id, ...inactive] } } },
    { $group: { _id: "$course", tutors: { $sum: 1 } } },
    { $lookup: { from: "courses", localField: "_id", foreignField: "_id", as: "course" } },
    { $unwind: "$course" },
    { $sort: { "course.code": 1 } },
  ]);

  return {
    teachable: [...passed.values()]
      .sort((a, b) => a.course.code.localeCompare(b.course.code))
      .map(({ course, grade }) => ({
        ...toCourse(course),
        grade,
        offerId: offered.get(String(course._id))?._id.toString() ?? null,
        /** A rejected course can be applied for again. */
        offerStatus: offered.get(String(course._id))?.status ?? null,
      })),
    seekable: majorCourses
      .filter((course) => !passed.has(String(course._id)))
      .map((course) => ({ ...toCourse(course), semester: course.recommendedSemester })),
    withTutors: tutored.map((row) => ({ ...toCourse(row.course), tutors: row.tutors })),
  };
};

/** GET /profile: the student's peer tutoring settings (defaults until they save them). */
const getProfile = async (user) => {
  const profile = await models.PeerTutoringProfile.findOne({ student: user._id })
    .populate({ path: "seekingCourses", select: "code name" })
    .lean();
  return {
    seekingCourses: (profile?.seekingCourses ?? []).map(toCourse),
    isPartnerVisible: profile?.isPartnerVisible ?? false,
    bio: profile?.bio ?? "",
  };
};

/** PUT /profile. Courses to get help in must be available courses of the major, not yet passed. */
const updateProfile = async (user, body) => {
  const major = user.studentProfile?.major;
  const [courses, passed] = await Promise.all([
    models.Course.find({ _id: { $in: body.seekingCourseIds }, isAvailable: true, majors: major })
      .select("code")
      .lean(),
    passedCourses(user._id),
  ]);
  const problems = [];
  if (courses.length !== body.seekingCourseIds.length) {
    problems.push("Some of these courses aren't available for your major.");
  }
  const alreadyPassed = courses.filter((course) => passed.has(String(course._id)));
  if (alreadyPassed.length) {
    problems.push(`You already passed ${alreadyPassed.map((c) => c.code).join(", ")}.`);
  }
  if (problems.length) {
    throw new AppError(problems.join(" "), 400, "VALIDATION_ERROR", {
      fieldErrors: { seekingCourseIds: problems },
    });
  }
  await models.PeerTutoringProfile.findOneAndUpdate(
    { student: user._id },
    {
      $set: {
        seekingCourses: body.seekingCourseIds,
        isPartnerVisible: body.isPartnerVisible,
        bio: body.bio,
      },
      $setOnInsert: { student: user._id },
    },
    { upsert: true, runValidators: true },
  );
  return getProfile(user);
};

/** GET /offers/mine: every offer of the student, whatever its status. */
const listMyOffers = async (user) => {
  const offers = await populateOffer(
    models.PeerTutorOffer.find({ tutor: user._id }).sort({ createdAt: 1 }),
  ).lean();
  return describeOffers(offers, user);
};

const findMyOffer = async (user, offerId) => {
  requireObjectId(offerId, "Tutor offer", "INVALID_OFFER_ID");
  const offer = await models.PeerTutorOffer.findOne({ _id: offerId, tutor: user._id });
  if (!offer) throw new AppError("Tutor offer not found.", 404, "OFFER_NOT_FOUND");
  return offer;
};

const describeOne = async (offerId, user) => {
  const offer = await populateOffer(models.PeerTutorOffer.findById(offerId)).lean();
  return (await describeOffers([offer], user))[0];
};

/**
 * POST /offers: apply to tutor a course the student passed. It waits for a coordinator (PENDING).
 * One offer per course; a rejected one is sent again with the new answers.
 */
const createOffer = async (user, body) => {
  const passed = await passedCourses(user._id);
  if (!passed.has(body.courseId)) {
    throw new AppError(
      "You can only tutor a course you passed.",
      409,
      "COURSE_NOT_PASSED",
    );
  }
  const application = {
    description: body.description,
    showGrade: body.showGrade,
    qualifications: body.qualifications,
    experience: body.experience,
    status: PeerTutorOfferStatus.PENDING,
    submittedAt: new Date(),
  };
  const again = await models.PeerTutorOffer.findOneAndUpdate(
    { tutor: user._id, course: body.courseId, status: PeerTutorOfferStatus.REJECTED },
    { $set: { ...application, reviewNote: "" }, $unset: { reviewedBy: 1, reviewedAt: 1 } },
    { runValidators: true },
  );
  if (again) return describeOne(again._id, user);

  const count = await models.PeerTutorOffer.countDocuments({
    tutor: user._id,
    status: { $ne: PeerTutorOfferStatus.REJECTED },
  });
  if (count >= MAX_OFFERS) {
    throw new AppError(`You can tutor at most ${MAX_OFFERS} courses.`, 409, "TOO_MANY_OFFERS");
  }
  let offer;
  try {
    offer = await models.PeerTutorOffer.create({ tutor: user._id, course: body.courseId, ...application });
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError("You already tutor this course or asked to.", 409, "OFFER_EXISTS");
    }
    throw error;
  }
  return describeOne(offer._id, user);
};

/** PATCH /offers/:offerId: the description, showing the grade, or pausing. Approved offers only. */
const updateOffer = async (user, offerId, body) => {
  const offer = await findMyOffer(user, offerId);
  if (!isApproved(offer)) {
    throw new AppError(
      offer.status === PeerTutorOfferStatus.PENDING
        ? "This course is waiting for a coordinator's approval. Withdraw it to change your answers."
        : "This course wasn't approved. Apply again to change your answers.",
      409,
      "OFFER_NOT_APPROVED",
    );
  }
  offer.set(body);
  await offer.save();
  return describeOne(offer._id, user);
};

/**
 * DELETE /offers/:offerId: withdraws an application, or removes an approved offer that never had
 * a session; others keep their history.
 */
const deleteOffer = async (user, offerId) => {
  const offer = await findMyOffer(user, offerId);
  if (await models.PeerTutoringSession.exists({ offer: offer._id })) {
    throw new AppError(
      "This course has sessions and reviews, so it can't be removed. Pause it instead.",
      409,
      "OFFER_HAS_SESSIONS",
    );
  }
  await offer.deleteOne();
  return { id: String(offer._id) };
};

/**
 * GET /tutors: active tutors of other students, best ranked first. `course` keeps one course;
 * `q` matches the course code or name, or the tutor's name.
 */
const listTutors = async (user, { course, q, page, limit }) => {
  const filter = {
    status: PeerTutorOfferStatus.ACTIVE,
    tutor: { $nin: [user._id, ...(await inactiveStudentIds())] },
  };
  if (course) filter.course = course;
  if (q) {
    const [courseIds, tutorIds] = await Promise.all([
      models.Course.distinct("_id", { $or: [{ code: looseRegex(q) }, { name: new RegExp(escapeRegex(q), "i") }] }),
      models.User.distinct("_id", { role: Role.STUDENT, fullName: new RegExp(escapeRegex(q), "i") }),
    ]);
    filter.$or = [{ course: { $in: courseIds } }, { tutor: { $in: tutorIds } }];
  }
  const [total, offers] = await Promise.all([
    models.PeerTutorOffer.countDocuments(filter),
    populateOffer(
      models.PeerTutorOffer.find(filter).sort(RANK_SORT).skip((page - 1) * limit).limit(limit),
    ).lean(),
  ]);
  return { data: await describeOffers(offers, user), meta: { page, limit, total } };
};

/**
 * GET /tutors/:offerId: one tutor offer, its rating breakdown, its upcoming sessions and the latest
 * reviews (anonymous: who wrote a review is never sent).
 */
const getTutor = async (user, offerId) => {
  requireObjectId(offerId, "Tutor offer", "INVALID_OFFER_ID");
  const offer = await populateOffer(models.PeerTutorOffer.findById(offerId)).lean();
  const mine = offer && String(offer.tutor?._id) === String(user._id);
  if (!offer || (!mine && (!offer.tutor?.isActive || !isApproved(offer)))) {
    throw new AppError("Tutor not found.", 404, "OFFER_NOT_FOUND");
  }
  const [row] = await describeOffers([offer], user);
  const [breakdown, reviews, sessions] = await Promise.all([
    models.PeerTutoringReview.aggregate([
      { $match: { offer: offer._id } },
      { $group: { _id: "$rating", count: { $sum: 1 } } },
    ]),
    models.PeerTutoringReview.find({ offer: offer._id })
      .select("rating comment createdAt")
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    models.PeerTutoringSession.find({
      offer: offer._id,
      status: PeerSessionStatus.SCHEDULED,
      startsAt: { $gt: new Date() },
    })
      .sort({ startsAt: 1 })
      .limit(20)
      .populate({ path: "course", select: "code name" })
      .populate({ path: "tutor", select: STUDENT_FIELDS })
      .lean(),
  ]);
  const counts = new Map(breakdown.map((b) => [b._id, b.count]));
  return {
    ...row,
    ratingBreakdown: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: counts.get(stars) ?? 0 })),
    sessions: sessions.map((session) => toSessionRow(session, user)),
    reviews: reviews.map((review) => ({
      id: String(review._id),
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt,
    })),
  };
};

module.exports = {
  MAX_OFFERS,
  passedCourses,
  STUDENT_FIELDS,
  inactiveStudentIds,
  listCourseOptions,
  getProfile,
  updateProfile,
  listMyOffers,
  createOffer,
  updateOffer,
  deleteOffer,
  listTutors,
  getTutor,
};
