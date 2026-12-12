const tutoring = require("../services/peerTutoring.service");
const sessions = require("../services/peerTutoringSession.service");
const partners = require("../services/studyPartner.service");
const applications = require("../services/peerTutorApplication.service");

const send = (fn, status = 200) => async (req, res) =>
  res.status(status).json({ success: true, data: await fn(req) });
const sendPage = (fn) => async (req, res) => res.json({ success: true, ...(await fn(req)) });

module.exports = {
  courses: send((req) => tutoring.listCourseOptions(req.user)),
  profile: send((req) => tutoring.getProfile(req.user)),
  updateProfile: send((req) => tutoring.updateProfile(req.user, req.body)),

  tutors: sendPage((req) => tutoring.listTutors(req.user, req.query)),
  tutor: send((req) => tutoring.getTutor(req.user, req.params.offerId)),
  myOffers: send((req) => tutoring.listMyOffers(req.user)),
  createOffer: send((req) => tutoring.createOffer(req.user, req.body), 201),
  updateOffer: send((req) => tutoring.updateOffer(req.user, req.params.offerId, req.body)),
  deleteOffer: send((req) => tutoring.deleteOffer(req.user, req.params.offerId)),

  sessions: sendPage((req) => sessions.listOpenSessions(req.user, req.query)),
  mySessions: send((req) => sessions.listMySessions(req.user)),
  session: send((req) => sessions.getSession(req.user, req.params.sessionId)),
  createSession: send((req) => sessions.createSession(req.user, req.body), 201),
  updateSession: send((req) => sessions.updateSession(req.user, req.params.sessionId, req.body)),
  cancelSession: send((req) => sessions.cancelSession(req.user, req.params.sessionId, req.body)),
  joinSession: send((req) => sessions.joinSession(req.user, req.params.sessionId)),
  leaveSession: send((req) => sessions.leaveSession(req.user, req.params.sessionId)),
  reviewSession: send((req) => sessions.reviewSession(req.user, req.params.sessionId, req.body)),

  partners: send((req) => partners.getPartners(req.user)),
  requestPartner: send((req) => partners.createRequest(req.user, req.body), 201),
  respondPartner: send((req) => partners.respond(req.user, req.params.requestId, req.body)),
  cancelPartner: send((req) => partners.cancel(req.user, req.params.requestId)),
  endPartner: send((req) => partners.end(req.user, req.params.requestId)),

  /** Coordinator: students' requests to tutor a course. */
  applications: sendPage((req) => applications.listApplications(req.query)),
  decideApplication: send((req) => applications.decide(req.user, req.params.offerId, req.body)),
};
