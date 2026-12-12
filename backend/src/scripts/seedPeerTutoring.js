/**
 * @file seedPeerTutoring.js
 * @description Dev command: fills the peer-tutoring collections with demo data so every tab has
 * something to show. It adds tutors on courses they passed, past sessions with reviews (and the
 * ratings they add up to), upcoming sessions, tutoring requests waiting for the coordinator (and one
 * that was turned down) and study-partner profiles and requests. The demo tutors are approved by
 * the Coordinator, mona.hassan. It writes
 * nothing outside the five peer-tutoring collections, and only adds: data students made themselves
 * is kept. Each demo item is skipped when it is already there (a tutor's course, a profile, a pair's
 * request), so it is safe to run again, and an upcoming demo session leaves out anyone who already
 * has a session at that time. `--reset` first deletes only this script's own demo items (its tutor
 * courses and tutoring requests with their sessions and reviews, its profiles and its partner
 * requests). It refuses to
 * run in production or against a database whose name doesn't contain "test", the same rule as
 * `npm run seed`.
 *
 * The main demo student is youssef.ali (CS, semester 3). He teaches CSEN 202, waits for approval
 * to teach CSEN 102, was turned down for PHYS 202, and wants help in Mathematics, as do several of
 * the students around him.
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
/** The coordinator who approved the demo tutors and turned down the demo rejections. */
const REVIEWER = "mona.hassan@guc.edu.eg";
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

/** Tutoring requests the coordinator hasn't approved: waiting ones, and turned-down ones with a reason. */
const APPLICATIONS = Object.freeze([
  {
    tutor: "youssef.ali", course: "CSEN 102", daysAgo: 1,
    description: "Introduction to Computer Science: binary, logic gates and the first programming ideas, with lots of small exercises.",
    qualifications: "I got an A in CSEN 102 and I still have all my solved tutorial sheets. My friends in the dorm already come to me with these topics before every quiz.",
  },
  {
    tutor: "hoda.samy", course: "CSEN 202", daysAgo: 2,
    description: "Java from scratch: loops, arrays and methods, writing small programs together in every session.",
    qualifications: "I passed CSEN 202 with a good grade and I enjoy programming. I helped two classmates prepare for the final last year and both passed.",
    experience: "Helped classmates before the final; volunteer at the CS club's coding nights.",
  },
  {
    tutor: "laila.mahmoud", course: "CSEN 102", daysAgo: 3,
    description: "The basics of computer science explained calmly, with past quiz questions at the end of each session.",
    qualifications: "I'm strong in the fundamentals and like explaining them. I prepared summary sheets for my study group that the whole group used.",
  },
  {
    tutor: "seif.hamdy", course: "CSEN 401", daysAgo: 4,
    description: "Computer Programming Lab revision: the milestones, debugging, and how to structure a bigger Java project.",
    qualifications: "Our team's CSEN 401 project got full marks and I was the one who did most of the design. I can explain how to plan the milestones so they don't pile up.",
    experience: "Team lead for the CSEN 401 project.",
  },
  {
    tutor: "lina.farouk", course: "DMET 502", daysAgo: 5,
    description: "Computer Graphics: transformations, the rendering pipeline and the assignments step by step.",
    qualifications: "Graphics is the area I'm specialising in and I'm doing my bachelor project in it. I passed DMET 502 with a high grade.",
  },
  {
    tutor: "youssef.ali", course: "PHYS 202", daysAgo: 9, rejected: { daysAgo: 7, note: "Thanks for applying. Please tell us more about how you'd run a session and which topics you'd cover, then send it again." },
    description: "Physics II problems.",
    qualifications: "I passed Physics II and I think I can help with it if people need someone.",
  },
  {
    tutor: "hassan.ibrahim", course: "ELCT 201", daysAgo: 12, rejected: { daysAgo: 10, note: "We already have enough tutors for ELCT 201 this term. Consider applying for a course that has fewer tutors." },
    description: "Digital Logic Design: Karnaugh maps, combinational and sequential circuits.",
    qualifications: "I got a B+ in ELCT 201 and like the subject. I can explain the circuits with diagrams.",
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

/** Whether a student already tutors or attends a session overlapping this time. */
const isBusy = (studentId, startsAt, endsAt) =>
  M.PeerTutoringSession.exists({
    status: E.PeerSessionStatus.SCHEDULED,
    $or: [{ tutor: studentId }, { "attendees.student": studentId }],
    startsAt: { $lt: endsAt },
    endsAt: { $gt: startsAt },
  });

const loadStudents = async () => {
  const handles = new Set([
    ...LEARNERS,
    ...OFFERS.map((o) => o.tutor),
    ...APPLICATIONS.map((a) => a.tutor),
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
    ...APPLICATIONS.map((a) => a.course),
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

/** What a demo tutor told the coordinator, when no other text is given. */
const approvedApplication = (spec, firstSession, reviewer) => ({
  qualifications:
    spec.qualifications ??
    `I passed ${spec.course} and know the material well. I've been explaining it to classmates before every quiz and exam.`,
  submittedAt: new Date(Date.now() - (firstSession + 2) * DAY),
  reviewedBy: reviewer,
  reviewedAt: new Date(Date.now() - (firstSession + 1) * DAY),
  reviewNote: "",
});

const seedOffer = async (spec, students, courses, reviewer) => {
  const tutor = students.get(spec.tutor);
  const course = courses.get(spec.course);
  if (!course || !(await hasPassed(tutor, course))) {
    console.log(`  skipped ${spec.tutor} ${spec.course}: not passed`);
    return;
  }
  const firstSession = Math.max(0, ...spec.past.map((p) => p.daysAgo)) + 3;
  const existing = await M.PeerTutorOffer.findOne({ tutor, course }).select("status reviewedAt").lean();
  if (existing) {
    // Demo tutors added before approvals existed get the approval they would have had.
    const approved = [E.PeerTutorOfferStatus.ACTIVE, E.PeerTutorOfferStatus.PAUSED].includes(existing.status);
    if (approved && !existing.reviewedAt) {
      await M.PeerTutorOffer.updateOne({ _id: existing._id }, { $set: approvedApplication(spec, firstSession, reviewer) });
      console.log(`  kept ${spec.tutor} ${spec.course}: already tutors it (marked approved by the coordinator)`);
    } else {
      console.log(`  kept ${spec.tutor} ${spec.course}: already tutors it`);
    }
    return;
  }
  const offer = await M.PeerTutorOffer.create({
    tutor,
    course,
    description: spec.description,
    showGrade: spec.showGrade,
    status: spec.status ?? E.PeerTutorOfferStatus.ACTIVE,
    ...approvedApplication(spec, firstSession, reviewer),
    createdAt: new Date(Date.now() - (firstSession + 2) * DAY),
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
    const endsAt = minutesAfter(startsAt, 90);
    if (await isBusy(tutor, startsAt, endsAt)) {
      console.log(`  skipped "${next.title}": ${spec.tutor} already has a session then`);
      continue;
    }
    const attendees = [];
    for (const attendee of attendeesFor(students, next.joined, 0, atHour(-1, 12))) {
      if (!(await isBusy(attendee.student, startsAt, endsAt))) attendees.push(attendee);
    }
    const online = next.mode === E.PeerSessionMode.ONLINE;
    await M.PeerTutoringSession.create({
      offer: offer._id, tutor, course,
      title: next.title,
      startsAt, endsAt,
      mode: next.mode ?? E.PeerSessionMode.IN_PERSON,
      location: online ? "https://meet.example.org/peer-revision" : "Library, group room 2",
      capacity: next.capacity,
      attendees,
      status: E.PeerSessionStatus.SCHEDULED,
    });
  }
  console.log(`  ${spec.tutor} ${spec.course}: ${spec.past.length} past, ${spec.upcoming.length} upcoming, ${count} reviews`);
};

const seedPartners = async (students, courses) => {
  for (const profile of PROFILES) {
    if (await M.PeerTutoringProfile.exists({ student: students.get(profile.student) })) {
      console.log(`  kept ${profile.student}'s own study profile`);
      continue;
    }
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
    if (await M.StudyPartnerRequest.exists({ pairKey: pairKey(requester, recipient) })) {
      console.log(`  kept ${r.from} and ${r.to}: they already have a request`);
      continue;
    }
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

/** Tutoring requests: waiting for the coordinator, or turned down with a reason. */
const seedApplications = async (students, courses, reviewer) => {
  for (const spec of APPLICATIONS) {
    const tutor = students.get(spec.tutor);
    const course = courses.get(spec.course);
    if (!course || !(await hasPassed(tutor, course))) {
      console.log(`  skipped ${spec.tutor} ${spec.course}: not passed`);
      continue;
    }
    if (await M.PeerTutorOffer.exists({ tutor, course })) {
      console.log(`  kept ${spec.tutor} ${spec.course}: already tutors it or asked to`);
      continue;
    }
    const submittedAt = new Date(Date.now() - spec.daysAgo * DAY);
    await M.PeerTutorOffer.create({
      tutor,
      course,
      description: spec.description,
      qualifications: spec.qualifications,
      experience: spec.experience ?? "",
      showGrade: false,
      submittedAt,
      createdAt: submittedAt,
      ...(spec.rejected
        ? {
            status: E.PeerTutorOfferStatus.REJECTED,
            reviewedBy: reviewer,
            reviewedAt: new Date(Date.now() - spec.rejected.daysAgo * DAY),
            reviewNote: spec.rejected.note,
          }
        : { status: E.PeerTutorOfferStatus.PENDING }),
    });
    console.log(`  ${spec.tutor} ${spec.course}: ${spec.rejected ? "turned down" : "waiting"}`);
  }
};

/** Deletes only what this script adds, so students' own peer-tutoring data stays. */
const removeDemoData = async (students, courses) => {
  const offers = await M.PeerTutorOffer.find({
    $or: [...OFFERS, ...APPLICATIONS].map((o) => ({ tutor: students.get(o.tutor), course: courses.get(o.course) })),
  }).distinct("_id");
  const [sessions, reviews, removed, profiles, requests] = await Promise.all([
    M.PeerTutoringSession.deleteMany({ offer: { $in: offers } }),
    M.PeerTutoringReview.deleteMany({ offer: { $in: offers } }),
    M.PeerTutorOffer.deleteMany({ _id: { $in: offers } }),
    M.PeerTutoringProfile.deleteMany({ student: { $in: PROFILES.map((p) => students.get(p.student)) } }),
    M.StudyPartnerRequest.deleteMany({
      pairKey: { $in: REQUESTS.map((r) => pairKey(students.get(r.from), students.get(r.to))) },
    }),
  ]);
  console.log(
    `Removed the demo data: ${removed.deletedCount} tutor courses, ${sessions.deletedCount} sessions, ` +
      `${reviews.deletedCount} reviews, ${profiles.deletedCount} profiles, ${requests.deletedCount} requests.`,
  );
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
    for (const name of PEER_MODELS) await M[name].syncIndexes();
    const [students, courses, reviewer] = await Promise.all([
      loadStudents(),
      loadCourses(),
      M.User.findOne({ email: REVIEWER, role: E.Role.COORDINATOR }).select("_id").lean(),
    ]);
    if (!reviewer) throw new Error(`Missing the coordinator ${REVIEWER} (run \`npm run seed\` first).`);
    if (RESET) await removeDemoData(students, courses);
    console.log("Tutors:");
    for (const offer of OFFERS) await seedOffer(offer, students, courses, reviewer._id);
    console.log("Tutoring requests:");
    await seedApplications(students, courses, reviewer._id);
    console.log("Study partners:");
    await seedPartners(students, courses);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
