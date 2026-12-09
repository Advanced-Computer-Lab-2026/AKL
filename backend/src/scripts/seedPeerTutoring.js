/**
 * @file seedPeerTutoring.js
 * @description Dev command: fills the peer-tutoring collections with demo data so every tab has
 * something to show. It adds tutors on courses they passed, past sessions with reviews (and the
 * ratings they add up to), upcoming sessions and study-partner profiles and requests. It writes
 * nothing outside the five peer-tutoring collections. It runs only once on a database: pass
 * `--reset` to clear those five collections first. It refuses to run in production or against a
 * database whose name doesn't contain "test", the same rule as `npm run seed`.
 *
 * The main demo student is youssef.ali (CS, semester 3). He teaches CSEN 202 and wants help in
 * Mathematics, as do several of the students around him.
 *
 * Needs the base data first: `npm run seed`.
 *
 * Usage (from backend/): npm run seed:peer-tutoring [-- --reset]
 */

const mongoose = require("mongoose");
const env = require("../config/env");
const connectDB = require("../config/db");
const M = require("../models");
const E = require("../models/enums");
const { pairKey, rankScore } = require("../utils/peerTutoring");

const REQUIRED_DB_NAME_PART = "test";
const DOMAIN = "@student.guc.edu.eg";
const RESET = process.argv.includes("--reset");

/** Students who join sessions and leave reviews. They have not passed the courses they attend. */
const LEARNERS = Object.freeze([
  "sara.ahmed", "omar.khaled", "adam.mostafa", "ziad.hossam", "mariam.abouelnaga",
  "mariam.saeed", "dina.fathy", "nour.sherif", "hoda.samy", "youssef.ali",
]);

const COMMENTS = Object.freeze({
  5: [
    "Clear from start to finish, and the practice problems were exactly what the exam asked.",
    "Explained every step and waited until we got it. Best revision I've been to.",
    "Very patient. The summary sheet alone was worth it.",
  ],
  4: [
    "Helpful and well prepared. It ran a little over time.",
    "Good examples. I'd have liked more time on the last topic.",
  ],
  3: ["Useful overview, but it went fast for me.", "Okay, a bit disorganised at the start."],
  2: ["It was hard to follow the explanations."],
});

/**
 * Each offer, its past sessions (with the ratings their attendees gave) and its upcoming sessions.
 * `learners` are indexes into LEARNERS; a rating of null means the attendee hasn't reviewed yet.
 */
const OFFERS = Object.freeze([
  {
    tutor: "yasmin.hosny",
    course: "CSEN 301",
    description: "Data structures revision, built around past exam problems: trees, heaps, hashing and graph traversals, with the complexity analysis that goes with each.",
    showGrade: true,
    past: [
      { daysAgo: 12, title: "Trees and heaps", ratings: [5, 5, 4, 5] },
      { daysAgo: 5, title: "Graphs: BFS, DFS and shortest paths", ratings: [5, 5, 5] },
    ],
    upcoming: [{ inDays: 3, hour: 16, title: "Hashing and the final review", capacity: 12, joined: [0, 1, 2] }],
  },
  {
    tutor: "ahmed.tawfik",
    course: "CSEN 301",
    description: "Data Structures and Algorithms revision. I go through the lecture topics in order and leave half the time for your own questions.",
    showGrade: true,
    past: [{ daysAgo: 9, title: "Sorting and recursion", ratings: [4, 5, 4] }],
    upcoming: [{ inDays: 6, hour: 14, title: "Dynamic programming, step by step", capacity: 8, joined: [3], mode: "ONLINE" }],
  },
  {
    tutor: "tarek.elsayed",
    course: "CSEN 301",
    description: "Quick revision of linked lists, stacks and queues before the quiz, with plenty of tracing exercises on paper.",
    showGrade: false,
    past: [{ daysAgo: 7, title: "Linked lists and stacks", ratings: [3, 4, 2] }],
    upcoming: [],
  },
  {
    tutor: "lina.farouk",
    course: "MATH 301",
    description: "Mathematics III made calm: series, multiple integrals and vector calculus, each topic with solved problems from previous finals.",
    showGrade: true,
    past: [
      { daysAgo: 14, title: "Power series", ratings: [5, 4, 5] },
      { daysAgo: 4, title: "Double and triple integrals", ratings: [5, 5, null], learners: [4, 5, 9] },
    ],
    upcoming: [{ inDays: 2, hour: 12, title: "Vector calculus", capacity: 6, joined: [9, 0, 1, 2, 3, 4] }],
  },
  {
    tutor: "hassan.ibrahim",
    course: "MATH 301",
    description: "I took Mathematics III last year. Small group revision where everyone solves at the board, so bring the sheet you're stuck on.",
    showGrade: false,
    past: [],
    upcoming: [{ inDays: 4, hour: 10, title: "Sheet 5 together", capacity: 5, joined: [] }],
  },
  {
    tutor: "nermine.salah",
    course: "MATH 301",
    description: "Revision of the whole Mathematics III syllabus in two long sessions before the final exam.",
    showGrade: true,
    status: "PAUSED",
    past: [{ daysAgo: 20, title: "Whole syllabus, part 1", ratings: [4, 4] }],
    upcoming: [],
  },
  {
    tutor: "ahmed.tawfik",
    course: "CSEN 501",
    description: "Databases I: ER diagrams, the relational model, SQL queries and normal forms, with a mock quiz at the end of every session.",
    showGrade: true,
    past: [{ daysAgo: 10, title: "ER diagrams to tables", ratings: [5, 4] }],
    upcoming: [{ inDays: 8, hour: 15, title: "SQL joins and subqueries", capacity: 10, joined: [6, 7] }],
  },
  {
    tutor: "seif.hamdy",
    course: "MATH 203",
    description: "Mathematics II from the beginning: integration techniques and differential equations, slowly and with many examples.",
    showGrade: false,
    past: [{ daysAgo: 6, title: "Integration by parts", ratings: [4, 3, 4], learners: [9, 2, 6] }],
    upcoming: [],
  },
  {
    tutor: "youssef.ali",
    course: "CSEN 202",
    description: "Introduction to Computer Programming: loops, arrays and methods in Java, with small exercises you write yourself during the session.",
    showGrade: true,
    past: [{ daysAgo: 3, title: "Loops and arrays", ratings: [5, 4], learners: [1, 3] }],
    upcoming: [{ inDays: 5, hour: 13, title: "Methods and recursion", capacity: 6, joined: [1, 2] }],
  },
  {
    tutor: "laila.mahmoud",
    course: "MATH 203",
    description: "I'm good at Mathematics II and happy to explain it. We go through the tutorial sheets and the past quizzes together.",
    showGrade: true,
    past: [],
    upcoming: [{ inDays: 7, hour: 11, title: "Tutorial sheet 3", capacity: 4, joined: [9] }],
  },
]);

/** Study-partner settings: what each student wants help in and whether others can find them. */
const PROFILES = Object.freeze([
  { student: "youssef.ali", seeking: ["MATH 203", "MATH 301"], visible: true, bio: "Comfortable with Java and programming basics, still finding my way in maths." },
  { student: "laila.mahmoud", seeking: ["CSEN 202", "CSEN 301"], visible: true, bio: "Good with calculus, want a partner for programming." },
  { student: "hoda.samy", seeking: ["MATH 301", "CSEN 401"], visible: true, bio: "Happy to help with Mathematics II." },
  { student: "lina.farouk", seeking: [], visible: true, bio: "Final-year DMET student, happy to help with maths and programming languages." },
  { student: "hassan.ibrahim", seeking: ["CSEN 501"], visible: true },
  { student: "seif.hamdy", seeking: ["CSEN 501"], visible: true, bio: "Morning person, prefer studying on campus." },
  { student: "sara.ahmed", seeking: ["CSEN 301", "MATH 301"], visible: false },
]);

/** Partner requests: requester offers `offered` and wants help in `wanted`. */
const REQUESTS = Object.freeze([
  { from: "laila.mahmoud", to: "youssef.ali", offered: "MATH 203", wanted: "CSEN 202", status: "PENDING", daysAgo: 1, message: "I can explain Maths II if you help me with Java loops. Tuesdays after 2 work for me." },
  { from: "youssef.ali", to: "hoda.samy", offered: "CSEN 202", wanted: "MATH 203", status: "ACCEPTED", daysAgo: 6, message: "Would you study Maths II with me? I can help with programming." },
  { from: "youssef.ali", to: "lina.farouk", offered: "CSEN 202", wanted: "MATH 301", status: "PENDING", daysAgo: 2 },
  { from: "seif.hamdy", to: "ahmed.tawfik", offered: "MATH 203", wanted: "CSEN 501", status: "DECLINED", daysAgo: 9 },
  { from: "hassan.ibrahim", to: "seif.hamdy", offered: "MATH 301", wanted: "CSEN 501", status: "ENDED", daysAgo: 25, endedDaysAgo: 11 },
]);

const DAY = 86400000;
const atHour = (days, hour) => {
  const date = new Date(Date.now() + days * DAY);
  date.setHours(hour, 0, 0, 0);
  return date;
};
const minutesAfter = (date, minutes) => new Date(date.getTime() + minutes * 60000);
const PEER_MODELS = ["PeerTutorOffer", "PeerTutoringSession", "PeerTutoringReview", "PeerTutoringProfile", "StudyPartnerRequest"];

const loadStudents = async () => {
  const handles = new Set([
    ...LEARNERS,
    ...OFFERS.map((o) => o.tutor),
    ...PROFILES.map((p) => p.student),
    ...REQUESTS.flatMap((r) => [r.from, r.to]),
  ]);
  const users = await M.User.find({ email: { $in: [...handles].map((h) => `${h}${DOMAIN}`) } })
    .select("email")
    .lean();
  const byHandle = new Map(users.map((u) => [u.email.replace(DOMAIN, ""), u._id]));
  const missing = [...handles].filter((h) => !byHandle.has(h));
  if (missing.length) throw new Error(`Missing students (run \`npm run seed\` first): ${missing.join(", ")}`);
  return byHandle;
};

const loadCourses = async () => {
  const codes = new Set([
    ...OFFERS.map((o) => o.course),
    ...PROFILES.flatMap((p) => p.seeking),
    ...REQUESTS.flatMap((r) => [r.offered, r.wanted]),
  ]);
  const courses = await M.Course.find({ code: { $in: [...codes] } }).select("code").lean();
  return new Map(courses.map((c) => [c.code, c._id]));
};

const hasPassed = (studentId, courseId) =>
  M.CourseEnrollment.exists({ student: studentId, course: courseId, status: E.EnrollmentStatus.PASSED });

/** Attendees for a session: the listed learners, or the first ones in the pool. */
const attendeesFor = (students, indexes, count, joinedAt) =>
  (indexes ?? [...Array(count).keys()]).map((i) => ({ student: students.get(LEARNERS[i]), joinedAt }));

const seedOffer = async (spec, students, courses) => {
  const tutor = students.get(spec.tutor);
  const course = courses.get(spec.course);
  if (!course || !(await hasPassed(tutor, course))) {
    console.log(`  skipped ${spec.tutor} ${spec.course}: not passed`);
    return;
  }
  const firstSession = Math.max(0, ...spec.past.map((p) => p.daysAgo)) + 3;
  const offer = await M.PeerTutorOffer.create({
    tutor,
    course,
    description: spec.description,
    showGrade: spec.showGrade,
    status: spec.status ?? E.PeerTutorOfferStatus.ACTIVE,
    createdAt: new Date(Date.now() - firstSession * DAY),
  });

  let count = 0;
  let sum = 0;
  for (const past of spec.past) {
    const startsAt = atHour(-past.daysAgo, 17);
    const session = await M.PeerTutoringSession.create({
      offer: offer._id, tutor, course,
      title: past.title,
      startsAt, endsAt: minutesAfter(startsAt, 90),
      mode: E.PeerSessionMode.IN_PERSON,
      location: "C7.203",
      capacity: Math.max(8, past.ratings.length),
      attendees: attendeesFor(students, past.learners, past.ratings.length, atHour(-past.daysAgo - 2, 10)),
      status: E.PeerSessionStatus.SCHEDULED,
    });
    const reviews = session.attendees
      .map((attendee, i) => ({ attendee, rating: past.ratings[i], i }))
      .filter(({ rating }) => rating != null)
      .map(({ attendee, rating, i }) => ({
        session: session._id, offer: offer._id, tutor, course,
        reviewer: attendee.student,
        rating,
        comment: COMMENTS[rating]?.[i % COMMENTS[rating].length],
        createdAt: minutesAfter(session.endsAt, 60 * (i + 1)),
      }));
    await M.PeerTutoringReview.insertMany(reviews);
    count += reviews.length;
    sum += reviews.reduce((total, r) => total + r.rating, 0);
  }
  await M.PeerTutorOffer.updateOne(
    { _id: offer._id },
    { ratingCount: count, ratingSum: sum, ratingScore: rankScore(count, sum) },
  );

  for (const next of spec.upcoming) {
    const startsAt = atHour(next.inDays, next.hour);
    const online = next.mode === E.PeerSessionMode.ONLINE;
    await M.PeerTutoringSession.create({
      offer: offer._id, tutor, course,
      title: next.title,
      startsAt, endsAt: minutesAfter(startsAt, 90),
      mode: next.mode ?? E.PeerSessionMode.IN_PERSON,
      location: online ? "https://meet.example.org/peer-revision" : "Library, group room 2",
      capacity: next.capacity,
      attendees: attendeesFor(students, next.joined, 0, atHour(-1, 12)),
      status: E.PeerSessionStatus.SCHEDULED,
    });
  }
  console.log(`  ${spec.tutor} ${spec.course}: ${spec.past.length} past, ${spec.upcoming.length} upcoming, ${count} reviews`);
};

const seedPartners = async (students, courses) => {
  for (const profile of PROFILES) {
    await M.PeerTutoringProfile.create({
      student: students.get(profile.student),
      seekingCourses: profile.seeking.map((code) => courses.get(code)).filter(Boolean),
      isPartnerVisible: profile.visible,
      bio: profile.bio,
    });
  }
  for (const r of REQUESTS) {
    const requester = students.get(r.from);
    const recipient = students.get(r.to);
    const responded = r.status !== E.StudyPartnerStatus.PENDING;
    await M.StudyPartnerRequest.create({
      requester, recipient,
      pairKey: pairKey(requester, recipient),
      offeredCourse: courses.get(r.offered),
      wantedCourse: courses.get(r.wanted),
      message: r.message,
      status: r.status,
      createdAt: new Date(Date.now() - r.daysAgo * DAY),
      ...(responded && { respondedAt: new Date(Date.now() - (r.daysAgo - 1) * DAY) }),
      ...(r.endedDaysAgo && { endedAt: new Date(Date.now() - r.endedDaysAgo * DAY), endedBy: requester }),
    });
    console.log(`  ${r.from} -> ${r.to}: ${r.status}`);
  }
};

(async () => {
  try {
    if (env.nodeEnv === "production") throw new Error("Demo seeding is disabled in production.");
    await connectDB();
    const dbName = mongoose.connection.name;
    if (!dbName.toLowerCase().includes(REQUIRED_DB_NAME_PART)) {
      throw new Error(`Peer-tutoring demo seed requires a database name containing "${REQUIRED_DB_NAME_PART}" (this one is "${dbName}").`);
    }
    console.log(`Database: ${dbName}`);
    if (RESET) {
      for (const name of PEER_MODELS) await M[name].deleteMany({});
      console.log("Cleared the peer-tutoring collections.");
    } else if (await M.PeerTutorOffer.exists({})) {
      console.log("Peer-tutoring data already exists. Run with --reset to replace it.");
      return;
    }
    for (const name of PEER_MODELS) await M[name].syncIndexes();
    const [students, courses] = await Promise.all([loadStudents(), loadCourses()]);
    console.log("Tutors:");
    for (const offer of OFFERS) await seedOffer(offer, students, courses);
    console.log("Study partners:");
    await seedPartners(students, courses);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
