/**
 * @file peerTutorApplication.service.js
 * @description Peer tutoring, the coordinator's side: a student's request to tutor a course (a
 * PENDING tutor offer) is approved or rejected with a reason (SchemaPlan.md section 9). Only an
 * approved offer is shown to students and can get sessions. Reads users, courses and enrollments.
 */

const models = require("../models");
const { EnrollmentStatus, PeerTutorOfferStatus, Role } = require("../models/enums");
const AppError = require("../utils/AppError");
const { averageRating, finalGrade, gradeLabel, requireObjectId, toCourse } = require("../utils/peerTutoring");

const { PENDING, ACTIVE, PAUSED, REJECTED } = PeerTutorOfferStatus;

/** The list's status filter, as stored statuses. Approved covers paused offers too. */
const STATUS_FILTER = {
  PENDING: { status: PENDING },
  APPROVED: { status: { $in: [ACTIVE, PAUSED] } },
  REJECTED: { status: REJECTED },
  ALL: {},
};

const STUDENT_FIELDS =
  "fullName email isActive studentProfile.studentId studentProfile.major studentProfile.currentSemester studentProfile.gpa";

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** What the coordinator sees of a status: a request is pending, approved or rejected. */
const shownStatus = (status) => (status === ACTIVE || status === PAUSED ? "APPROVED" : status);

/** Each offer's tutor's final grade in its course, keyed by offer id. */
const gradesFor = async (offers) => {
  if (!offers.length) return new Map();
  const enrollments = await models.CourseEnrollment.find({
    status: EnrollmentStatus.PASSED,
    $or: offers.map((offer) => ({ student: offer.tutor._id, course: offer.course._id })),
  })
    .select("student course results")
    .lean();
  const byPair = new Map(enrollments.map((e) => [`${e.student}:${e.course}`, gradeLabel(finalGrade(e.results))]));
  return new Map(offers.map((offer) => [String(offer._id), byPair.get(`${offer.tutor._id}:${offer.course._id}`) ?? null]));
};

const toRow = (offer, grade) => {
  const profile = offer.tutor.studentProfile ?? {};
  return {
    id: String(offer._id),
    status: shownStatus(offer.status),
    isPaused: offer.status === PAUSED,
    student: {
      id: String(offer.tutor._id),
      fullName: offer.tutor.fullName,
      email: offer.tutor.email,
      studentId: profile.studentId ?? null,
      major: profile.major ?? null,
      semester: profile.currentSemester ?? null,
      gpa: profile.gpa ?? null,
      isActive: offer.tutor.isActive !== false,
    },
    course: toCourse(offer.course),
    grade,
    qualifications: offer.qualifications ?? "",
    experience: offer.experience ?? "",
    description: offer.description,
    submittedAt: offer.submittedAt ?? offer.createdAt,
    review: offer.reviewedAt
      ? { by: offer.reviewedBy?.fullName ?? null, at: offer.reviewedAt, note: offer.reviewNote ?? "" }
      : null,
    rating: { average: averageRating(offer.ratingCount, offer.ratingSum), count: offer.ratingCount },
  };
};

const populate = (query) =>
  query
    .populate({ path: "tutor", select: STUDENT_FIELDS })
    .populate({ path: "course", select: "code name" })
    .populate({ path: "reviewedBy", select: "fullName" });

const toRows = async (offers) => {
  const grades = await gradesFor(offers);
  return offers.map((offer) => toRow(offer, grades.get(String(offer._id)) ?? null));
};

/**
 * GET /tutor-applications?status&q&page&limit: pending requests (the longest waiting first) by
 * default; `q` matches the student's name, email or ID, or the course code or name.
 */
const listApplications = async ({ status, q, page, limit }) => {
  const filter = { ...STATUS_FILTER[status] };
  if (q) {
    const pattern = new RegExp(escapeRegex(q), "i");
    const loose = new RegExp([...q.replace(/\s+/g, "")].map(escapeRegex).join("\\s*"), "i");
    const [studentIds, courseIds] = await Promise.all([
      models.User.distinct("_id", {
        role: Role.STUDENT,
        $or: [{ fullName: pattern }, { email: pattern }, { "studentProfile.studentId": pattern }],
      }),
      models.Course.distinct("_id", { $or: [{ code: loose }, { name: pattern }] }),
    ]);
    filter.$or = [{ tutor: { $in: studentIds } }, { course: { $in: courseIds } }];
  }
  const sort = status === "PENDING" ? { submittedAt: 1, _id: 1 } : { reviewedAt: -1, createdAt: -1, _id: 1 };
  const [total, pending, offers] = await Promise.all([
    models.PeerTutorOffer.countDocuments(filter),
    models.PeerTutorOffer.countDocuments({ status: PENDING }),
    populate(models.PeerTutorOffer.find(filter).sort(sort).skip((page - 1) * limit).limit(limit)).lean(),
  ]);
  return { data: await toRows(offers), meta: { page, limit, total, counts: { pending } } };
};

/**
 * POST /tutor-applications/:offerId/decision { decision, note }: approves (the offer goes live) or
 * rejects (with a reason the student sees). A request is decided once; the update only matches a
 * pending one, so two coordinators deciding at once can't both win.
 */
const decide = async (user, offerId, { decision, note }) => {
  requireObjectId(offerId, "Tutor request", "INVALID_APPLICATION_ID");
  const decided = await models.PeerTutorOffer.findOneAndUpdate(
    { _id: offerId, status: PENDING },
    {
      $set: {
        status: decision === "APPROVED" ? ACTIVE : REJECTED,
        reviewedBy: user._id,
        reviewedAt: new Date(),
        reviewNote: note,
      },
    },
    { returnDocument: "after", runValidators: true },
  );
  if (!decided) {
    const exists = await models.PeerTutorOffer.exists({ _id: offerId });
    throw exists
      ? new AppError("This request was already decided.", 409, "APPLICATION_ALREADY_DECIDED")
      : new AppError("Tutor request not found.", 404, "APPLICATION_NOT_FOUND");
  }
  const offer = await populate(models.PeerTutorOffer.findById(decided._id)).lean();
  return (await toRows([offer]))[0];
};

module.exports = { listApplications, decide };
