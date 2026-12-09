/**
 * @file peerTutoring.routes.js
 * @description Peer tutoring, mounted at /api/peer-tutoring (SchemaPlan.md section 9). Students
 * tutor courses they passed, run sessions other students join and rate (the ratings rank the
 * tutors), and pair up one-to-one as study partners. Students only: every other role gets 403.
 */

const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const asyncHandler = require("../utils/asyncHandler");
const { Role } = require("../models/enums");
const schemas = require("../validators/peerTutoring.validator");
const controller = require("../controllers/peerTutoring.controller");

router.use(asyncHandler(authenticate));
router.use(requireRole(Role.STUDENT));

/** GET /courses: { teachable, seekable, withTutors } for the signed-in student. */
router.get("/courses", asyncHandler(controller.courses));

/** GET, PUT /profile: courses the student wants help in, partner visibility and a short bio. */
router.get("/profile", asyncHandler(controller.profile));
router.put("/profile", validate(schemas.profileSchema), asyncHandler(controller.updateProfile));

/** GET /tutors?course&q&page&limit: other students' active offers, best ranked first. */
router.get("/tutors", validate(schemas.listQuerySchema, "query"), asyncHandler(controller.tutors));
/** GET /tutors/:offerId: one offer with its rating breakdown and latest reviews (anonymous). */
router.get("/tutors/:offerId", asyncHandler(controller.tutor));

/** The student's own offers: list, create (a passed course), change or pause, remove. */
router.get("/offers/mine", asyncHandler(controller.myOffers));
router.post("/offers", validate(schemas.createOfferSchema), asyncHandler(controller.createOffer));
router.patch("/offers/:offerId", validate(schemas.updateOfferSchema), asyncHandler(controller.updateOffer));
router.delete("/offers/:offerId", asyncHandler(controller.deleteOffer));

/** GET /sessions?course&q&page&limit: upcoming sessions by other tutors, soonest first. */
router.get("/sessions", validate(schemas.listQuerySchema, "query"), asyncHandler(controller.sessions));
/** GET /sessions/mine: { upcoming, past } the student hosts or joined. */
router.get("/sessions/mine", asyncHandler(controller.mySessions));
router.post("/sessions", validate(schemas.createSessionSchema), asyncHandler(controller.createSession));
router.get("/sessions/:sessionId", asyncHandler(controller.session));
router.patch(
  "/sessions/:sessionId",
  validate(schemas.updateSessionSchema),
  asyncHandler(controller.updateSession),
);
router.post(
  "/sessions/:sessionId/cancel",
  validate(schemas.cancelSessionSchema),
  asyncHandler(controller.cancelSession),
);
/** POST joins (takes a seat), DELETE leaves (before the session starts). */
router.post("/sessions/:sessionId/join", asyncHandler(controller.joinSession));
router.delete("/sessions/:sessionId/join", asyncHandler(controller.leaveSession));
/** PUT /sessions/:sessionId/review { rating 1-5, comment? }: attendees, once the session ended. */
router.put(
  "/sessions/:sessionId/review",
  validate(schemas.reviewSchema),
  asyncHandler(controller.reviewSession),
);

/** GET /partners: strengths, wishes, suggested partners, requests and partnerships. */
router.get("/partners", asyncHandler(controller.partners));
router.post(
  "/partners/requests",
  validate(schemas.partnerRequestSchema),
  asyncHandler(controller.requestPartner),
);
router.post(
  "/partners/requests/:requestId/respond",
  validate(schemas.partnerResponseSchema),
  asyncHandler(controller.respondPartner),
);
router.post("/partners/requests/:requestId/cancel", asyncHandler(controller.cancelPartner));
router.post("/partners/requests/:requestId/end", asyncHandler(controller.endPartner));

module.exports = router;
