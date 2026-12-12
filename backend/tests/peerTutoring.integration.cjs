/**
 * Peer tutoring (SchemaPlan.md section 9) against a real replica set: who can tutor what, the
 * ranking, sessions (seats, clashes, the last-seat race, cancelling), reviews and study partners.
 *
 * `npm run test:peer-tutoring` uses mongodb-memory-server. To use a replica set you already have,
 * set INTEGRATION_MONGODB_URI to one whose database name contains "integration-test": this suite
 * empties every collection it can see.
 */
require("./setupEnv");
const { test, before: beforeAll, after: afterAll, beforeEach } = require("node:test");
const { expect } = require("expect");
const mongoose = require("mongoose");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const M = require("../src/models");
const E = require("../src/models/enums");
const app = require("../src/app");
const { rankScore } = require("../src/utils/peerTutoring");

let repl;
let f;

beforeAll(async () => {
  const uri = process.env.INTEGRATION_MONGODB_URI;
  if (uri) {
    if (!/integration-test/i.test(new URL(uri).pathname)) {
      throw new Error("INTEGRATION_MONGODB_URI must name a database containing 'integration-test'.");
    }
    await mongoose.connect(uri);
  } else {
    const { MongoMemoryReplSet } = require("mongodb-memory-server");
    repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(repl.getUri());
  }
  await Promise.all(Object.values(M).map((model) => model.init()));
});

afterAll(async () => {
  await mongoose.disconnect();
  if (repl) await repl.stop();
});

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const inHours = (hours) => new Date(Date.now() + hours * HOUR);

const token = (user) => `Bearer ${jwt.sign({ sub: String(user._id) }, process.env.JWT_SECRET)}`;
const api = (user) => ({
  get: (path) => request(app).get(`/api/peer-tutoring${path}`).set("Authorization", token(user)),
  post: (path, body) => request(app).post(`/api/peer-tutoring${path}`).set("Authorization", token(user)).send(body),
  put: (path, body) => request(app).put(`/api/peer-tutoring${path}`).set("Authorization", token(user)).send(body),
  patch: (path, body) => request(app).patch(`/api/peer-tutoring${path}`).set("Authorization", token(user)).send(body),
  del: (path) => request(app).delete(`/api/peer-tutoring${path}`).set("Authorization", token(user)),
});

let counter = 0;
const makeStudent = (key, extra = {}) =>
  M.User.create({
    email: `${key}@student.guc.edu.eg`,
    fullName: key.replace(/\./g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    role: E.Role.STUDENT,
    passwordHash: "x",
    isActive: extra.isActive ?? true,
    studentProfile: {
      studentId: `61-${String(1000 + (counter += 1))}`,
      studentType: E.StudentType.NORMAL,
      major: extra.major ?? "CS",
      currentSemester: 5,
      academicStanding: E.AcademicStanding.GOOD_ACADEMIC_STANDING,
      studyGroup: "T1",
    },
  });

const pass = (student, course, term, grade = "A") =>
  M.CourseEnrollment.create({
    student: student._id,
    course: course._id,
    term: term._id,
    status: E.EnrollmentStatus.PASSED,
    creditHours: 4,
    results: [{ sitting: "REGULAR", grade, passed: true, recordedAt: new Date() }],
  });

/** Courses TST 101/202/303, students who passed some of them, a staff member and an inactive tutor. */
const fixture = async () => {
  const coordinator = await M.User.create({
    email: "pt.coordinator@guc.edu.eg",
    fullName: "Pt Coordinator",
    role: E.Role.COORDINATOR,
    passwordHash: "x",
  });
  const term = await M.AcademicTerm.create({
    academicYear: "2025-2026",
    season: E.Season.WINTER,
    termStart: new Date(Date.now() - 300 * DAY),
    teachingStart: new Date(Date.now() - 290 * DAY),
    teachingEnd: new Date(Date.now() - 200 * DAY),
    termEnd: new Date(Date.now() - 190 * DAY),
    advisingDeadline: new Date(Date.now() - 280 * DAY),
    swapDeadline: new Date(Date.now() - 280 * DAY),
    createdBy: coordinator._id,
  });
  const mkCourse = (code, name, semester) =>
    M.Course.create({
      code,
      name,
      lectureHours: 2,
      tutorialHours: 2,
      courseType: E.CourseType.CORE,
      majors: ["CS"],
      recommendedSemester: semester,
      offeringSeasons: ["WINTER"],
      createdBy: coordinator._id,
    });
  const [cs, math, physics] = [
    await mkCourse("TST 101", "Computer Science Basics", 1),
    await mkCourse("TST 202", "Mathematics II", 2),
    await mkCourse("TST 303", "Physics III", 3),
  ];
  const [amr, bassel, carma, dalia, eman, ghost] = await Promise.all([
    makeStudent("amr.tutor"),
    makeStudent("bassel.tutor"),
    makeStudent("carma.tutor"),
    makeStudent("dalia.learner"),
    makeStudent("eman.learner"),
    makeStudent("ghost.tutor", { isActive: false }),
  ]);
  await Promise.all([
    pass(amr, cs, term, "Ap"),
    pass(bassel, cs, term, "B"),
    pass(carma, cs, term, "C"),
    pass(ghost, cs, term),
    pass(dalia, math, term, "Am"),
    pass(eman, physics, term),
  ]);
  return { coordinator, term, cs, math, physics, amr, bassel, carma, dalia, eman, ghost };
};

beforeEach(async () => {
  await Promise.all(Object.values(M).map((model) => model.deleteMany({})));
  f = await fixture();
});

const QUALIFIED = "I got an A, I helped my section with the assignments all term.";
const coordinatorApi = (user) => ({
  get: (path) => request(app).get(`/api/tutor-applications${path}`).set("Authorization", token(user)),
  post: (path, body) =>
    request(app).post(`/api/tutor-applications${path}`).set("Authorization", token(user)).send(body),
});

/** Applies to tutor a course; it waits for a coordinator. */
const apply = async (who, course, body = {}) => {
  const res = await api(who).post("/offers", {
    courseId: String(course._id),
    description: "Past papers, recursion and everything in between.",
    qualifications: QUALIFIED,
    ...body,
  });
  expect(res.status).toBe(201);
  expect(res.body.data.status).toBe("PENDING");
  return res.body.data;
};

/** Applies, then the coordinator approves: the offer is live. */
const offer = async (who, course, body = {}) => {
  const applied = await apply(who, course, body);
  const res = await coordinatorApi(f.coordinator).post(`/${applied.id}/decision`, { decision: "APPROVED" });
  expect(res.status).toBe(200);
  return { ...applied, status: "ACTIVE" };
};

const sessionBody = (offerId, extra = {}) => ({
  offerId,
  title: "Midterm revision",
  startsAt: inHours(24).toISOString(),
  durationMinutes: 90,
  mode: "IN_PERSON",
  location: "C7.203",
  capacity: 5,
  ...extra,
});

/** A session that already happened, with these attendees, written directly (the API refuses past times). */
const pastSession = (offerDoc, attendees, extra = {}) =>
  M.PeerTutoringSession.create({
    offer: offerDoc.id,
    tutor: offerDoc.tutor.id,
    course: offerDoc.course.id,
    title: "Old revision",
    startsAt: inHours(-5),
    endsAt: inHours(-4),
    mode: "IN_PERSON",
    location: "B1.01",
    capacity: 10,
    attendees: attendees.map((student) => ({ student: student._id, joinedAt: inHours(-30) })),
    ...extra,
  });

test("only students can use peer tutoring", async () => {
  expect((await request(app).get("/api/peer-tutoring/tutors")).status).toBe(401);
  expect((await api(f.coordinator).get("/tutors")).status).toBe(403);
  expect((await api(f.dalia).get("/tutors")).status).toBe(200);
});

test("courses: tutor only what you passed, ask about what you haven't", async () => {
  const res = await api(f.amr).get("/courses");
  expect(res.status).toBe(200);
  expect(res.body.data.teachable).toEqual([
    expect.objectContaining({ code: "TST 101", grade: "A+", offerId: null }),
  ]);
  expect(res.body.data.seekable.map((c) => c.code)).toEqual(["TST 202", "TST 303"]);

  const refused = await api(f.amr).post("/offers", {
    courseId: String(f.math._id),
    description: "I never took this but I am confident anyway.",
    qualifications: QUALIFIED,
  });
  expect(refused.status).toBe(409);
  expect(refused.body.error.code).toBe("COURSE_NOT_PASSED");

  const short = await api(f.amr).post("/offers", { courseId: String(f.cs._id), description: "hi" });
  expect(short.status).toBe(400);
  expect(Object.keys(short.body.error.details.fieldErrors)).toEqual(["description", "qualifications"]);

  await offer(f.amr, f.cs);
  const again = await api(f.amr).post("/offers", {
    courseId: String(f.cs._id).toUpperCase(),
    description: "Second offer for the very same course here.",
    qualifications: QUALIFIED,
  });
  expect(again.body.error.code).toBe("OFFER_EXISTS");
  const withTutors = (await api(f.dalia).get("/courses")).body.data.withTutors;
  expect(withTutors).toEqual([expect.objectContaining({ code: "TST 101", tutors: 1 })]);
});

test("tutoring requests: a coordinator approves or rejects with a reason before anyone tutors", async () => {
  const pending = await apply(f.amr, f.cs, { experience: "TA for the lab sessions" });
  expect(pending.application).toMatchObject({ qualifications: QUALIFIED, experience: "TA for the lab sessions", reviewNote: "" });

  // Waiting: hidden from other students, no sessions, no changes, not a partner strength.
  expect((await api(f.dalia).get("/tutors")).body.data).toHaveLength(0);
  expect((await api(f.dalia).get(`/tutors/${pending.id}`)).status).toBe(404);
  expect((await api(f.amr).get(`/tutors/${pending.id}`)).status).toBe(200);
  const early = await api(f.amr).post("/sessions", sessionBody(pending.id));
  expect(early.body.error.code).toBe("OFFER_NOT_APPROVED");
  expect((await api(f.amr).patch(`/offers/${pending.id}`, { status: "ACTIVE" })).body.error.code).toBe("OFFER_NOT_APPROVED");
  expect((await api(f.amr).get("/courses")).body.data.teachable[0]).toMatchObject({ offerStatus: "PENDING" });

  // Coordinators only; the list shows the student, their grade and their answers.
  expect((await coordinatorApi(f.amr).get("/")).status).toBe(403);
  const list = await coordinatorApi(f.coordinator).get("/?q=amr");
  expect(list.status).toBe(200);
  expect(list.body.meta).toMatchObject({ total: 1, counts: { pending: 1 } });
  expect(list.body.data[0]).toMatchObject({
    status: "PENDING",
    grade: "A+",
    qualifications: QUALIFIED,
    course: expect.objectContaining({ code: "TST 101" }),
    student: expect.objectContaining({ fullName: "Amr Tutor", studentId: expect.any(String) }),
  });

  // A rejection needs a reason; the student reads it and can apply again.
  const noReason = await coordinatorApi(f.coordinator).post(`/${pending.id}/decision`, { decision: "REJECTED" });
  expect(noReason.status).toBe(400);
  const rejected = await coordinatorApi(f.coordinator).post(`/${pending.id}/decision`, {
    decision: "REJECTED",
    note: "Please describe how you would run a session.",
  });
  expect(rejected.body.data).toMatchObject({ status: "REJECTED", review: expect.objectContaining({ by: "Pt Coordinator" }) });
  const twice = await coordinatorApi(f.coordinator).post(`/${pending.id}/decision`, { decision: "APPROVED" });
  expect(twice.status).toBe(409);
  expect(twice.body.error.code).toBe("APPLICATION_ALREADY_DECIDED");
  const mine = (await api(f.amr).get("/offers/mine")).body.data[0];
  expect(mine).toMatchObject({ status: "REJECTED", application: expect.objectContaining({ reviewNote: "Please describe how you would run a session." }) });

  const again = await apply(f.amr, f.cs, { qualifications: `${QUALIFIED} I'd go through past finals.` });
  expect(again.id).toBe(pending.id);
  expect(again.application.reviewNote).toBe("");
  expect((await coordinatorApi(f.coordinator).get("/?status=REJECTED")).body.data).toHaveLength(0);

  // Approved: live for students, and sessions can be scheduled.
  const approved = await coordinatorApi(f.coordinator).post(`/${pending.id}/decision`, { decision: "APPROVED" });
  expect(approved.body.data.status).toBe("APPROVED");
  expect((await api(f.dalia).get("/tutors")).body.data).toHaveLength(1);
  expect((await api(f.amr).post("/sessions", sessionBody(pending.id))).status).toBe(201);
  expect((await coordinatorApi(f.coordinator).get("/?status=APPROVED")).body.data).toHaveLength(1);

  // A pending request can be withdrawn.
  const withdrawn = await apply(f.bassel, f.cs);
  expect((await api(f.bassel).del(`/offers/${withdrawn.id}`)).status).toBe(200);
  expect((await coordinatorApi(f.coordinator).get("/")).body.meta.counts.pending).toBe(0);
});

test("tutors are ranked by a Bayesian average; paused, inactive and own offers are left out", async () => {
  const [a, b, c] = [await offer(f.amr, f.cs), await offer(f.bassel, f.cs), await offer(f.carma, f.cs, { showGrade: true })];
  await M.PeerTutorOffer.create({ tutor: f.ghost._id, course: f.cs._id, description: "Inactive but still listed?", status: "ACTIVE" });
  // Amr: one 5-star review. Bassel: six 4.8-ish reviews. Carma: none.
  await M.PeerTutorOffer.updateOne({ _id: a.id }, { ratingCount: 1, ratingSum: 5, ratingScore: rankScore(1, 5) });
  await M.PeerTutorOffer.updateOne({ _id: b.id }, { ratingCount: 6, ratingSum: 29, ratingScore: rankScore(6, 29) });

  const res = await api(f.dalia).get(`/tutors?course=${f.cs._id}`);
  expect(res.status).toBe(200);
  expect(res.body.data.map((row) => row.tutor.fullName)).toEqual(["Bassel Tutor", "Amr Tutor", "Carma Tutor"]);
  expect(res.body.data[0].courseRank).toEqual({ rank: 1, of: 3 });
  expect(res.body.data[0].rating).toMatchObject({ average: 4.8, count: 6 });
  expect(res.body.data[0].grade).toBeNull();
  expect(res.body.data[2].grade).toBe("C");
  expect(res.body.meta.total).toBe(3);

  const own = await api(f.amr).get("/tutors");
  expect(own.body.data.map((row) => row.tutor.fullName)).not.toContain("Amr Tutor");

  await api(f.carma).patch(`/offers/${c.id}`, { status: "PAUSED" });
  const search = await api(f.dalia).get("/tutors?q=tst101");
  expect(search.body.data.map((row) => row.tutor.fullName)).toEqual(["Bassel Tutor", "Amr Tutor"]);
  expect((await api(f.dalia).get("/tutors?q=bassel")).body.data).toHaveLength(1);
});

test("scheduling: future only, no overlap for the tutor, online needs an https link, not while paused", async () => {
  const o = await offer(f.amr, f.cs);
  const past = await api(f.amr).post("/sessions", sessionBody(o.id, { startsAt: inHours(-1).toISOString() }));
  expect(past.status).toBe(400);
  expect(past.body.error.details.fieldErrors.startsAt).toBeDefined();

  const insecure = await api(f.amr).post("/sessions", sessionBody(o.id, { mode: "ONLINE", location: "http://meet.example.com" }));
  expect(insecure.status).toBe(400);

  const first = await api(f.amr).post("/sessions", sessionBody(o.id));
  expect(first.status).toBe(201);
  expect(first.body.data).toMatchObject({ isMine: true, seatsLeft: 5, durationMinutes: 90, phase: "UPCOMING" });

  const overlapping = await api(f.amr).post("/sessions", sessionBody(o.id, { startsAt: inHours(25).toISOString() }));
  expect(overlapping.status).toBe(409);
  expect(overlapping.body.error.code).toBe("SESSION_CLASH");

  await api(f.amr).patch(`/offers/${o.id}`, { status: "PAUSED" });
  const paused = await api(f.amr).post("/sessions", sessionBody(o.id, { startsAt: inHours(48).toISOString() }));
  expect(paused.body.error.code).toBe("OFFER_PAUSED");

  const notMine = await api(f.bassel).post("/sessions", sessionBody(o.id, { startsAt: inHours(72).toISOString() }));
  expect(notMine.status).toBe(404);
});

test("joining: seats, own session, twice, online link only for attendees, leaving gives the seat back", async () => {
  const o = await offer(f.amr, f.cs);
  const created = await api(f.amr).post(
    "/sessions",
    sessionBody(o.id, { mode: "ONLINE", location: "https://meet.example.com/abc", capacity: 2 }),
  );
  const id = created.body.data.id;

  expect((await api(f.amr).post(`/sessions/${id}/join`)).body.error.code).toBe("OWN_SESSION");
  const before = await api(f.dalia).get(`/sessions/${id}`);
  expect(before.body.data).toMatchObject({ location: null, tutorEmail: null, attendees: null });

  const joined = await api(f.dalia).post(`/sessions/${id}/join`);
  expect(joined.status).toBe(200);
  expect(joined.body.data).toMatchObject({
    isJoined: true,
    seatsLeft: 1,
    location: "https://meet.example.com/abc",
    tutorEmail: "amr.tutor@student.guc.edu.eg",
  });
  expect((await api(f.dalia).post(`/sessions/${id}/join`)).body.error.code).toBe("ALREADY_JOINED");
  // A joined session moves from the list to join into the student's own sessions.
  const openIds = async (user) => (await api(user).get("/sessions")).body.data.map((s) => s.id);
  expect(await openIds(f.dalia)).not.toContain(id);
  expect(await openIds(f.eman)).toContain(id);
  const mine = await api(f.dalia).get("/sessions/mine");
  expect(mine.body.data.upcoming.map((s) => s.id)).toContain(id);

  const host = await api(f.amr).get(`/sessions/${id}`);
  expect(host.body.data.attendees).toEqual([
    expect.objectContaining({ fullName: "Dalia Learner", email: "dalia.learner@student.guc.edu.eg" }),
  ]);

  expect((await api(f.eman).post(`/sessions/${id}/join`)).body.data.seatsLeft).toBe(0);
  const tooLow = await api(f.amr).patch(`/sessions/${id}`, { capacity: 1 });
  expect(tooLow.body.error.code).toBe("CAPACITY_TOO_LOW");
  expect((await api(f.carma).post(`/sessions/${id}/join`)).body.error.code).toBe("SESSION_FULL");

  const left = await api(f.eman).del(`/sessions/${id}/join`);
  expect(left.body.data).toMatchObject({ isJoined: false, seatsLeft: 1, location: null });
  expect((await api(f.eman).del(`/sessions/${id}/join`)).body.error.code).toBe("NOT_JOINED");
  const shrink = await api(f.amr).patch(`/sessions/${id}`, { capacity: 1, title: "Final revision" });
  expect(shrink.body.data).toMatchObject({ capacity: 1, seatsLeft: 0, title: "Final revision" });
  // Online -> in person without a new location is refused by validation.
  expect((await api(f.amr).patch(`/sessions/${id}`, { mode: "IN_PERSON" })).status).toBe(400);
});

test("the last seat goes to exactly one of two students joining at once", async () => {
  const o = await offer(f.amr, f.cs);
  const id = (await api(f.amr).post("/sessions", sessionBody(o.id, { capacity: 1 }))).body.data.id;
  const results = await Promise.all([api(f.dalia).post(`/sessions/${id}/join`), api(f.eman).post(`/sessions/${id}/join`)]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  expect(results.find((r) => r.status === 409).body.error.code).toBe("SESSION_FULL");
  const stored = await M.PeerTutoringSession.findById(id).lean();
  expect(stored.attendees).toHaveLength(1);
});

test("a student can't join two sessions at the same time", async () => {
  const [a, b] = [await offer(f.amr, f.cs), await offer(f.bassel, f.cs)];
  const s1 = (await api(f.amr).post("/sessions", sessionBody(a.id))).body.data.id;
  const s2 = (await api(f.bassel).post("/sessions", sessionBody(b.id, { startsAt: inHours(24.5).toISOString() }))).body.data.id;
  expect((await api(f.dalia).post(`/sessions/${s1}/join`)).status).toBe(200);
  const clash = await api(f.dalia).post(`/sessions/${s2}/join`);
  expect(clash.status).toBe(409);
  expect(clash.body.error.code).toBe("SESSION_CLASH");
  expect(clash.body.error.message).toContain("Midterm revision");
});

test("cancelling: only the tutor, then nobody can join; attendees still see it", async () => {
  const o = await offer(f.amr, f.cs);
  const id = (await api(f.amr).post("/sessions", sessionBody(o.id))).body.data.id;
  await api(f.dalia).post(`/sessions/${id}/join`);
  expect((await api(f.dalia).post(`/sessions/${id}/cancel`, {})).status).toBe(403);
  const cancelled = await api(f.amr).post(`/sessions/${id}/cancel`, { reason: "Exam moved" });
  expect(cancelled.body.data).toMatchObject({ status: "CANCELLED", phase: "CANCELLED", cancelReason: "Exam moved" });
  expect((await api(f.eman).post(`/sessions/${id}/join`)).body.error.code).toBe("SESSION_CANCELLED");
  expect((await api(f.amr).post(`/sessions/${id}/cancel`, {})).body.error.code).toBe("SESSION_CANCELLED");
  const mine = await api(f.dalia).get("/sessions/mine");
  expect(mine.body.data.upcoming).toEqual([expect.objectContaining({ id, status: "CANCELLED", role: "ATTENDEE" })]);
  const open = await api(f.eman).get("/sessions");
  expect(open.body.data).toEqual([]);
});

test("reviews: attendees of finished sessions, once each, and the ranking follows", async () => {
  const o = await offer(f.amr, f.cs);
  const done = await pastSession(o, [f.dalia, f.eman]);
  const cancelled = await pastSession(o, [f.dalia], { status: "CANCELLED", title: "Called off" });
  const upcoming = (await api(f.amr).post("/sessions", sessionBody(o.id))).body.data.id;
  await api(f.dalia).post(`/sessions/${upcoming}/join`);

  expect((await api(f.bassel).put(`/sessions/${done._id}/review`, { rating: 5 })).status).toBe(403);
  expect((await api(f.amr).put(`/sessions/${done._id}/review`, { rating: 5 })).status).toBe(403);
  expect((await api(f.dalia).put(`/sessions/${upcoming}/review`, { rating: 5 })).body.error.code).toBe("SESSION_NOT_OVER");
  expect((await api(f.dalia).put(`/sessions/${cancelled._id}/review`, { rating: 5 })).body.error.code).toBe("SESSION_CANCELLED");
  expect((await api(f.dalia).put(`/sessions/${done._id}/review`, { rating: 6 })).status).toBe(400);

  const first = await api(f.dalia).put(`/sessions/${done._id}/review`, { rating: 2, comment: "Too fast" });
  expect(first.status).toBe(200);
  expect(first.body.data.myReview).toEqual({ rating: 2, comment: "Too fast" });
  await api(f.dalia).put(`/sessions/${done._id}/review`, { rating: 5, comment: "Clear on a second look" });
  await api(f.eman).put(`/sessions/${done._id}/review`, { rating: 4 });

  expect(await M.PeerTutoringReview.countDocuments()).toBe(2);
  const stored = await M.PeerTutorOffer.findById(o.id).lean();
  expect(stored).toMatchObject({ ratingCount: 2, ratingSum: 9 });
  expect(stored.ratingScore).toBeCloseTo(rankScore(2, 9));

  const detail = await api(f.bassel).get(`/tutors/${o.id}`);
  expect(detail.body.data.rating).toMatchObject({ average: 4.5, count: 2 });
  expect(detail.body.data.sessions.map((s) => s.id)).toEqual([upcoming]);
  expect(detail.body.data.sessionsHeld).toBe(1);
  expect(detail.body.data.ratingBreakdown.find((b) => b.stars === 5).count).toBe(1);
  expect(detail.body.data.reviews[0]).not.toHaveProperty("reviewer");

  const mine = await api(f.dalia).get("/sessions/mine");
  expect(mine.body.data.past.find((s) => s.id === String(done._id))).toMatchObject({
    canReview: true,
    myReview: { rating: 5 },
  });
  const hosted = await api(f.amr).get("/sessions/mine");
  expect(hosted.body.data.past.find((s) => s.id === String(done._id)).reviewSummary).toEqual({ count: 2, average: 4.5 });

  expect((await api(f.amr).get("/offers/mine")).body.data[0]).toMatchObject({ canRemove: false, upcomingSessions: 1 });
  expect((await api(f.amr).del(`/offers/${o.id}`)).body.error.code).toBe("OFFER_HAS_SESSIONS");
  const fresh = await offer(f.bassel, f.cs);
  expect(fresh.canRemove).toBe(true);
  expect((await api(f.bassel).del(`/offers/${fresh.id}`)).status).toBe(200);
});

test("study partners: matches, one open request per pair, email only once accepted", async () => {
  await offer(f.amr, f.cs);
  await offer(f.dalia, f.math);
  await offer(f.eman, f.physics);

  const passedIt = await api(f.dalia).put("/profile", { seekingCourseIds: [String(f.math._id)], isPartnerVisible: true });
  expect(passedIt.status).toBe(400);
  await api(f.amr).put("/profile", { seekingCourseIds: [String(f.math._id)], isPartnerVisible: true, bio: "CS fan" });
  await api(f.dalia).put("/profile", { seekingCourseIds: [String(f.cs._id), String(f.physics._id)], isPartnerVisible: true });
  await api(f.eman).put("/profile", { seekingCourseIds: [], isPartnerVisible: true });

  const view = await api(f.dalia).get("/partners");
  expect(view.body.data.strengths.map((c) => c.code)).toEqual(["TST 202"]);
  expect(view.body.data.matches.map((m) => [m.student.fullName, m.isMutual])).toEqual([
    ["Amr Tutor", true],
    ["Eman Learner", false],
  ]);

  const hidden = await api(f.dalia).post("/partners/requests", {
    recipientId: String(f.bassel._id),
    offeredCourseId: String(f.math._id),
    wantedCourseId: String(f.cs._id),
  });
  expect(hidden.body.error.code).toBe("PARTNER_NOT_AVAILABLE");
  const wrongCourse = await api(f.dalia).post("/partners/requests", {
    recipientId: String(f.amr._id),
    offeredCourseId: String(f.physics._id),
    wantedCourseId: String(f.cs._id),
  });
  expect(wrongCourse.body.error.code).toBe("NOT_YOUR_STRENGTH");

  const sent = await api(f.dalia).post("/partners/requests", {
    recipientId: String(f.amr._id),
    offeredCourseId: String(f.math._id),
    wantedCourseId: String(f.cs._id),
    message: "Swap explanations weekly?",
  });
  expect(sent.status).toBe(201);
  expect(sent.body.data).toMatchObject({ direction: "OUTGOING", status: "PENDING", partner: { email: null } });
  const reverse = await api(f.amr).post("/partners/requests", {
    recipientId: String(f.dalia._id),
    offeredCourseId: String(f.cs._id),
    wantedCourseId: String(f.math._id),
  });
  expect(reverse.body.error.code).toBe("PARTNER_REQUEST_EXISTS");

  const id = sent.body.data.id;
  expect((await api(f.dalia).post(`/partners/requests/${id}/respond`, { decision: "ACCEPTED" })).status).toBe(403);
  expect((await api(f.eman).post(`/partners/requests/${id}/respond`, { decision: "ACCEPTED" })).status).toBe(404);
  const accepted = await api(f.amr).post(`/partners/requests/${id}/respond`, { decision: "ACCEPTED" });
  expect(accepted.body.data).toMatchObject({
    status: "ACCEPTED",
    direction: "INCOMING",
    youExplain: { code: "TST 101" },
    theyExplain: { code: "TST 202" },
    partner: { email: "dalia.learner@student.guc.edu.eg" },
  });
  expect((await api(f.amr).post(`/partners/requests/${id}/respond`, { decision: "DECLINED" })).body.error.code).toBe(
    "REQUEST_ALREADY_CLOSED",
  );
  expect((await api(f.dalia).get("/partners")).body.data.active).toHaveLength(1);

  const ended = await api(f.dalia).post(`/partners/requests/${id}/end`);
  expect(ended.body.data.status).toBe("ENDED");
  const again = await api(f.amr).post("/partners/requests", {
    recipientId: String(f.dalia._id),
    offeredCourseId: String(f.cs._id),
    wantedCourseId: String(f.math._id),
  });
  expect(again.status).toBe(201);
  const cancelled = await api(f.amr).post(`/partners/requests/${again.body.data.id}/cancel`);
  expect(cancelled.body.data.status).toBe("CANCELLED");
  expect((await api(f.amr).get("/partners")).body.data.history).toHaveLength(2);
});
