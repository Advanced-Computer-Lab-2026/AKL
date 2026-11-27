/**
 * @file seedStudentRecords.js
 * @description Dev data for the advising student's records, so their pages
 * have something to show: academic history and transcripts (Reqs 54-56),
 * mandatory-course candidates (61), scheduling preferences (57, 58) and the
 * wallet (89). Run `npm run seed` first (it creates the users, the current
 * term and the course catalogue).
 *
 * Every advising student gets past results. Youssef and Laila have hand-written
 * records (below); the rest are generated (see generateRecords):
 * - Youssef Ali (CS): two past terms of results, including a fail passed in
 *   the first makeup, a course still failed after both makeups and an
 *   unattended course. No preferences, so #57 can be tried from scratch.
 * - Laila Mahmoud (DMET): two past terms (a pass in the second makeup, a
 *   failed and an unattended course), submitted preferences and a few
 *   wallet transactions.
 * - Everyone else: one term per past semester (semester 1 up to the one
 *   before their current semester), with that semester's curriculum courses.
 *   Grades sit around their seeded GPA, and their advising reason shows up:
 *   failed courses (incl. makeups), unattended courses or, on probation, a
 *   fail. Generated from the email, so re-running gives the same records.
 *   Current courses still come from their schedule (seed.js), and only show
 *   once it's PROCESSED, so the other workflow scenarios are left alone.
 *
 * The failed and unattended courses above are the students' mandatory courses (61). Youssef and
 * Laila also get mandatory-course removal requests in each state (see REMOVAL_REQUESTS): pending,
 * approved (the course leaves the mandatory list) and rejected.
 *
 * Each student's completed credit hours are set to the total of their PASSED
 * enrollments (GPA is left as seed.js set it).
 *
 * Idempotent: past terms, enrollments and preferences are upserted, and
 * Laila's wallet transactions are only added while she has none. Same safety
 * rule as seed.js: refuses to run in production or against a database whose
 * name doesn't contain "test".
 *
 * Usage (from backend/): npm run seed:records
 */

const mongoose = require("mongoose");
const env = require("../config/env");
const connectDB = require("../config/db");
const {
  AcademicTerm,
  Course,
  CourseEnrollment,
  MandatoryRemovalRequest,
  SchedulingPreference,
  User,
  WalletTransaction,
} = require("../models");
const { recordTransaction } = require("../services/walletTransaction.service");
const { toTermDates } = require("../utils/termDates");
const { MOCK_TERM } = require("./seedData");

const REQUIRED_DB_NAME_PART = "test";
const ADMIN_EMAIL = "karim.adel@guc.edu.eg";

/** GUC scale: lower is better; F fails. */
const GRADE_POINTS = {
  Ap: 0.7, A: 1.0, Am: 1.3, Bp: 1.7, B: 2.0, Bm: 2.3, Cp: 2.7,
  C: 3.0, Cm: 3.3, Dp: 3.7, D: 4.0, F: 5.0,
};

/** Past terms, so transcripts have whole years to show. All end before the mock term starts. */
const PAST_TERMS = {
  // Older terms, only used by the senior-year students' longer histories (SENIOR_OUTCOMES).
  S2122: {
    academicYear: "2021-2022",
    season: "SPRING",
    ...toTermDates({
      termStart: "2022-02-01",
      termEnd: "2022-06-30",
      teachingStart: "2022-02-10",
      teachingEnd: "2022-06-10",
      advisingDeadline: "2022-02-20",
      swapDeadline: "2022-03-01",
    }),
  },
  W2223: {
    academicYear: "2022-2023",
    season: "WINTER",
    ...toTermDates({
      termStart: "2022-09-01",
      termEnd: "2023-01-31",
      teachingStart: "2022-09-20",
      teachingEnd: "2023-01-10",
      advisingDeadline: "2022-10-15",
      swapDeadline: "2022-10-31",
    }),
  },
  S2223: {
    academicYear: "2022-2023",
    season: "SPRING",
    ...toTermDates({
      termStart: "2023-02-01",
      termEnd: "2023-06-30",
      teachingStart: "2023-02-10",
      teachingEnd: "2023-06-10",
      advisingDeadline: "2023-02-20",
      swapDeadline: "2023-03-01",
    }),
  },
  W2324: {
    academicYear: "2023-2024",
    season: "WINTER",
    ...toTermDates({
      termStart: "2023-09-01",
      termEnd: "2024-01-31",
      teachingStart: "2023-09-20",
      teachingEnd: "2024-01-10",
      advisingDeadline: "2023-10-15",
      swapDeadline: "2023-10-31",
    }),
  },
  S2324: {
    academicYear: "2023-2024",
    season: "SPRING",
    ...toTermDates({
      termStart: "2024-02-01",
      termEnd: "2024-06-30",
      teachingStart: "2024-02-10",
      teachingEnd: "2024-06-10",
      advisingDeadline: "2024-02-20",
      swapDeadline: "2024-03-01",
    }),
  },
  W2425: {
    academicYear: "2024-2025",
    season: "WINTER",
    ...toTermDates({
      termStart: "2024-09-01",
      termEnd: "2025-01-31",
      teachingStart: "2024-09-20",
      teachingEnd: "2025-01-10",
      advisingDeadline: "2024-10-15",
      swapDeadline: "2024-10-31",
    }),
  },
  S2425: {
    academicYear: "2024-2025",
    season: "SPRING",
    ...toTermDates({
      termStart: "2025-02-01",
      termEnd: "2025-06-30",
      teachingStart: "2025-02-10",
      teachingEnd: "2025-06-10",
      advisingDeadline: "2025-02-20",
      swapDeadline: "2025-03-01",
    }),
  },
  W2526: {
    academicYear: "2025-2026",
    season: "WINTER",
    ...toTermDates({
      termStart: "2025-09-01",
      termEnd: "2026-01-31",
      teachingStart: "2025-09-20",
      teachingEnd: "2026-01-10",
      advisingDeadline: "2025-10-15",
      swapDeadline: "2025-10-31",
    }),
  },
  S2526: {
    academicYear: "2025-2026",
    season: "SPRING",
    ...toTermDates({
      termStart: "2026-02-01",
      termEnd: "2026-06-30",
      teachingStart: "2026-02-10",
      teachingEnd: "2026-06-10",
      advisingDeadline: "2026-02-20",
      swapDeadline: "2026-03-01",
    }),
  },
};

/**
 * Each enrollment: [course code, term key, status, results]. A result is
 * [sitting, grade]; `passed` and `gradePoints` follow from the grade.
 * Only past terms: academic history takes "current courses" from the
 * student's visible schedule (studentCourses.service.js), not from
 * IN_PROGRESS enrollments, and those would add an empty transcript year.
 */
const RECORDS = {
  "youssef.ali@student.guc.edu.eg": [
    ["CSEN 102", "W2526", "PASSED", [["REGULAR", "B"]]],
    ["MATH 103", "W2526", "PASSED", [["REGULAR", "F"], ["FIRST_MAKEUP", "C"]]],
    ["CHEM 102", "W2526", "PASSED", [["REGULAR", "Cp"]]],
    ["PHYS 101", "W2526", "UNATTENDED", []],
    ["DE 101", "W2526", "PASSED", [["REGULAR", "A"]]],
    ["CSEN 202", "S2526", "PASSED", [["REGULAR", "Bm"]]],
    ["MATH 203", "S2526", "FAILED", [["REGULAR", "F"], ["FIRST_MAKEUP", "F"], ["SECOND_MAKEUP", "F"]]],
    ["ELCT 201", "S2526", "PASSED", [["REGULAR", "D"]]],
    ["PHYS 202", "S2526", "PASSED", [["REGULAR", "C"]]],
  ],
  "laila.mahmoud@student.guc.edu.eg": [
    ["CSEN 102", "W2526", "PASSED", [["REGULAR", "Ap"]]],
    ["MATH 103", "W2526", "PASSED", [["REGULAR", "Bp"]]],
    ["PHYS 101", "W2526", "PASSED", [["REGULAR", "F"], ["FIRST_MAKEUP", "F"], ["SECOND_MAKEUP", "Dp"]]],
    ["CHEMP 102", "W2526", "UNATTENDED", []],
    ["CSEN 202", "S2526", "FAILED", [["REGULAR", "F"], ["FIRST_MAKEUP", "F"]]],
    ["MATH 203", "S2526", "PASSED", [["REGULAR", "B"]]],
    ["ELCT 201", "S2526", "PASSED", [["REGULAR", "Cm"]]],
  ],
};

/**
 * Removal requests for the current term, by student email. Each: [course code, reason, status,
 * advisor's note, coordinator's response note]. Requested by the student's advisor and decided by
 * a coordinator.
 */
const REMOVAL_REQUESTS = {
  "youssef.ali@student.guc.edu.eg": [
    ["PHYS 101", "DEFERRAL_RESTRICTED_PAIR", "APPROVED", "Would sit two physics courses together.", "Approved: defer PHYS 101."],
  ],
  "laila.mahmoud@student.guc.edu.eg": [
    ["CSEN 202", "MAKEUP_ELIGIBILITY", "PENDING", "Failed the first makeup; one failed course, so the second makeup is open.", null],
    ["CHEMP 102", "DEFERRAL_OVER_157_HOURS", "REJECTED", "Asking to defer.", "Rejected: completed hours are not above 157."],
  ],
};

/** Upserts a student's removal requests; re-running updates them in place. Returns how many. */
const seedRemovalRequests = async (student, term, coordinator, requests) => {
  // A student with no advisor (Laila) gets the first seeded advisor as requester.
  const advisor =
    student.studentProfile.advisorHistory?.at(-1)?.advisor ?? (await User.findOne({ role: "ADVISOR" }).select("_id"))?._id;
  if (!advisor) throw new Error("Run `npm run seed` first: no advisor found.");
  for (const [code, reason, status, note, responseNote] of requests) {
    const course = await findCourse(code, student.studentProfile.major);
    const decided = status !== "PENDING";
    await MandatoryRemovalRequest.updateOne(
      { student: student._id, term: term._id, course: course._id, reason },
      {
        $set: {
          note,
          status,
          statusUpdatedAt: new Date(),
          requestedBy: advisor,
          ...(decided && { responseNote, decidedBy: coordinator._id, decidedAt: new Date() }),
        },
      },
      { upsert: true, runValidators: true },
    );
  }
  return requests.length;
};

/** Request texts by reason, for the generated requests. */
const GENERATED_NOTES = {
  MAKEUP_ELIGIBILITY: "Failed the regular exam; the makeup exam is still open.",
  DEFERRAL_OVER_157_HOURS: "Student is past 157 completed hours.",
  DEFERRAL_RESTRICTED_PAIR: "Would sit two courses of the same subject together.",
};
const GENERATED_STATUSES = ["PENDING", "APPROVED", "REJECTED", "PENDING"];

/**
 * Removal requests for a student without hand-written ones: one on their first mandatory course
 * and, with three or more, one on their third. Statuses cycle with `index` so every state shows up.
 */
const generatedRemovals = async (student, index) => {
  const enrollments = await CourseEnrollment.find({
    student: student._id,
    status: { $in: ["FAILED", "UNATTENDED"] },
  })
    .populate("course", "code")
    .lean();
  const mandatory = enrollments.filter((e) => e.course).sort((a, b) => a.course.code.localeCompare(b.course.code));
  const picks = mandatory.length >= 3 ? [mandatory[1], mandatory[2]] : [];
  return picks.filter(Boolean).map((enrollment, n) => {
    const reason =
      enrollment.status === "FAILED"
        ? "MAKEUP_ELIGIBILITY"
        : (index + n) % 2
          ? "DEFERRAL_OVER_157_HOURS"
          : "DEFERRAL_RESTRICTED_PAIR";
    const status = GENERATED_STATUSES[(index + n) % GENERATED_STATUSES.length];
    const responseNote = { PENDING: null, APPROVED: "Approved.", REJECTED: "Rejected: the reason does not apply." }[status];
    return [enrollment.course.code, reason, status, GENERATED_NOTES[reason], responseNote];
  });
};

/** Most recent past term first: the semester before the current one is S2526. */
const PAST_TERM_KEYS_NEWEST_FIRST = ["S2526", "W2526", "S2425", "W2425"];

/** Small deterministic PRNG (mulberry32), seeded from the email. */
const randomFor = (text) => {
  let seed = [...text].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const PASSING_GRADES = Object.keys(GRADE_POINTS).filter((grade) => grade !== "F");

/** The passing grade closest to `points` (0.7 best, 4.0 worst). */
const nearestPassingGrade = (points) =>
  PASSING_GRADES.reduce((best, grade) =>
    Math.abs(GRADE_POINTS[grade] - points) < Math.abs(GRADE_POINTS[best] - points) ? grade : best,
  );

/** How many courses each advising reason fails, leaves unattended or passes only in a makeup. */
const SCENARIOS = {
  FAILED_COURSES: { failed: 3, unattended: 1, makeupPasses: 2 },
  UNATTENDED_COURSES: { failed: 1, unattended: 3, makeupPasses: 1 },
  PROBATION: { failed: 2, unattended: 1, makeupPasses: 2 },
  DEFAULT: { failed: 0, unattended: 0, makeupPasses: 1 },
};

/**
 * Past records for one student in the RECORDS format: each past semester's
 * curriculum courses in its own term, graded around the student's GPA.
 */
const generateRecords = (student, curriculum) => {
  const random = randomFor(student.email);
  const profile = student.studentProfile;
  const pastSemesters = Math.min(profile.currentSemester - 1, PAST_TERM_KEYS_NEWEST_FIRST.length);
  const targetGpa = profile.gpa ?? 2.5;

  const taken = [];
  for (let semester = 1; semester <= pastSemesters; semester += 1) {
    const termKey = PAST_TERM_KEYS_NEWEST_FIRST[pastSemesters - semester];
    curriculum
      .filter((course) => course.recommendedSemester === semester)
      .sort((a, b) => a.code.localeCompare(b.code))
      .forEach((course) => taken.push({ code: course.code, termKey }));
  }

  // Pick distinct courses for the scenario, then grade the rest normally.
  const { failed, unattended, makeupPasses } =
    SCENARIOS[profile.advisingReason] ?? SCENARIOS.DEFAULT;
  const pool = [...taken.keys()];
  const outcome = new Map();
  const assign = (kind) => {
    if (pool.length > 0) outcome.set(pool.splice(Math.floor(random() * pool.length), 1)[0], kind);
  };
  const FAILED_KINDS = ["FAILED_ONCE", "FAILED_TWICE", "FAILED_ALL"];
  for (let i = 0; i < failed; i += 1) assign(FAILED_KINDS[i % FAILED_KINDS.length]);
  for (let i = 0; i < unattended; i += 1) assign("UNATTENDED");
  for (let i = 0; i < makeupPasses; i += 1) assign(i % 2 ? "PASSED_SECOND" : "PASSED_FIRST");

  const passingGrade = () => nearestPassingGrade(targetGpa + (random() - 0.5) * 1.4);

  return taken.map(({ code, termKey }, index) => {
    switch (outcome.get(index)) {
      case "FAILED_ONCE":
        return [code, termKey, "FAILED", [["REGULAR", "F"]]];
      case "FAILED_ALL":
        return [code, termKey, "FAILED", [["REGULAR", "F"], ["FIRST_MAKEUP", "F"], ["SECOND_MAKEUP", "F"]]];
      case "FAILED_TWICE":
        return [code, termKey, "FAILED", [["REGULAR", "F"], ["FIRST_MAKEUP", "F"]]];
      case "UNATTENDED":
        return [code, termKey, "UNATTENDED", []];
      case "PASSED_FIRST":
        return [code, termKey, "PASSED", [["REGULAR", "F"], ["FIRST_MAKEUP", passingGrade()]]];
      case "PASSED_SECOND":
        return [code, termKey, "PASSED", [["REGULAR", "F"], ["FIRST_MAKEUP", "F"], ["SECOND_MAKEUP", passingGrade()]]];
      default:
        return [code, termKey, "PASSED", [["REGULAR", passingGrade()]]];
    }
  });
};

/**
 * Senior-year students for graduation plans (Reqs 103-115): by email, the courses that did NOT go
 * through the first time. Every other course of a semester before their current one is PASSED.
 * - FAILED_ALL: failed every sitting. The second makeup only exists for a student with one or two
 *   failed courses, so only Yasmin (one failed course) gets it.
 * - FAILED_TWICE: failed the regular exam and the first makeup, for a student with three failed courses.
 * - UNATTENDED: never taken, so it only appears under remaining courses.
 * What each has left over for the graduation plan:
 * - Ahmed: nothing from earlier semesters. Tarek: nothing either, but semester 10 alone (28h) is over his limit.
 * - Yasmin: one failed course (CSEN 502), the exit-exam case.
 * - Nermine: three failed semester 5 courses, too many for an exit exam.
 * - Lina: one unattended semester 6 course (DMET 601).
 * Course seasons are not touched; they come from the curriculum as seeded.
 */
const SENIOR_OUTCOMES = {
  "ahmed.tawfik@student.guc.edu.eg": {},
  "yasmin.hosny@student.guc.edu.eg": { "CSEN 502": "FAILED_ALL" },
  "tarek.elsayed@student.guc.edu.eg": {},
  "nermine.salah@student.guc.edu.eg": {
    "DMET 501": "FAILED_TWICE",
    "DMET 502": "FAILED_TWICE",
    "MATH 501": "FAILED_TWICE",
  },
  "lina.farouk@student.guc.edu.eg": { "DMET 601": "UNATTENDED" },
};

/** The terms of a senior student's history, oldest first. The last one is the term before the current one. */
const SENIOR_TERMS_OLDEST_FIRST = ["S2122", "W2223", "S2223", "W2324", "S2324", "W2425", "S2425", "W2526", "S2526"];

/**
 * Past records for a senior-year student in the RECORDS format: one term per semester before the
 * current one, ending with the term before the current one, graded around their GPA.
 */
const generateSeniorRecords = (student, curriculum) => {
  const random = randomFor(student.email);
  const { currentSemester, gpa = 2.5 } = student.studentProfile;
  const outcomes = SENIOR_OUTCOMES[student.email];
  const past = currentSemester - 1;
  const termOf = (semester) => SENIOR_TERMS_OLDEST_FIRST[SENIOR_TERMS_OLDEST_FIRST.length - past + semester - 1];
  const passingGrade = () => nearestPassingGrade(gpa + (random() - 0.5) * 1.4);

  return curriculum
    .filter((course) => course.recommendedSemester <= past)
    .sort((a, b) => a.recommendedSemester - b.recommendedSemester || a.code.localeCompare(b.code))
    .map(({ code, recommendedSemester }) => {
      const termKey = termOf(recommendedSemester);
      switch (outcomes[code]) {
        case "FAILED_ALL":
          return [code, termKey, "FAILED", [["REGULAR", "F"], ["FIRST_MAKEUP", "F"], ["SECOND_MAKEUP", "F"]]];
        case "FAILED_TWICE":
          return [code, termKey, "FAILED", [["REGULAR", "F"], ["FIRST_MAKEUP", "F"]]];
        case "UNATTENDED":
          return [code, termKey, "UNATTENDED", []];
        default:
          return [code, termKey, "PASSED", [["REGULAR", passingGrade()]]];
      }
    });
};

/** The student's curriculum, the same courses academic history uses. */
const findCurriculum = (profile) =>
  Course.find({ faculty: profile.faculty ?? "MET", majors: profile.major, isAvailable: true })
    .select("code recommendedSemester")
    .lean();

/** Laila's submitted preferences for the current term (#58). Youssef gets none. */
const LAILA_PREFERENCES = {
  note: "I work part-time on Thursdays, so I'd like them off if possible.",
  items: [
    { kind: "DESIRED_DAY_OFF", day: "THURSDAY" },
    { kind: "PREFERRED_GROUP", courseCode: "MATH 301", slotType: "LECTURE", groupNumber: 2 },
    { kind: "AVOIDED_TIME_RANGE", startTime: "08:15", endTime: "10:00" },
    { kind: "PREFERRED_DAY", day: "SUNDAY" },
  ],
};

/** Laila's wallet (#89), recorded through the wallet service so the balance follows. */
const LAILA_WALLET = [
  { type: "REFUND_CREDIT", amount: "1500.00", related: "REQUEST" },
  { type: "PAYMENT_DEBIT", amount: "450.00", related: "PAYMENT" },
  { type: "REFUND_CREDIT", amount: "200.00", related: "REQUEST" },
];

/** Recorded-at dates per term, so the "latest result" is the last sitting. */
const recordedAt = (term, index) =>
  new Date(term.termEnd.getTime() - (3 - index) * 7 * 24 * 60 * 60 * 1000);

const upsertTerm = async (data, adminId) => {
  const existing = await AcademicTerm.findOne({
    academicYear: data.academicYear,
    season: data.season,
  });
  if (existing) return { term: existing, created: false };
  return {
    term: await AcademicTerm.create({ ...data, createdBy: adminId }),
    created: true,
  };
};

/** The course with this code that the student's major takes. */
const findCourse = async (code, major) => {
  const course = await Course.findOne({ code, majors: major });
  if (!course) {
    throw new Error(
      `Course ${code} (${major}) is not in the catalogue. Run \`npm run seed\` first.`,
    );
  }
  return course;
};

const seedEnrollments = async (student, terms, records) => {
  const major = student.studentProfile.major;
  let count = 0;

  for (const [code, termKey, status, results] of records) {
    const course = await findCourse(code, major);
    const term = terms[termKey];
    await CourseEnrollment.updateOne(
      { student: student._id, course: course._id, term: term._id },
      {
        $set: {
          status,
          creditHours: course.creditHours ?? course.totalHours,
          results: results.map(([sitting, grade], index) => ({
            sitting,
            grade,
            gradePoints: GRADE_POINTS[grade],
            passed: grade !== "F",
            recordedAt: recordedAt(term, index),
          })),
        },
      },
      { upsert: true, runValidators: true },
    );
    count += 1;
  }
  return count;
};

/**
 * Academic history reads completed hours from the profile, not from the
 * enrollments, so match it to the PASSED courses the page lists (it skips
 * enrollments whose course was deleted).
 */
const syncCompletedHours = async (student) => {
  const passed = await CourseEnrollment.find({
    student: student._id,
    status: "PASSED",
  })
    .select("course creditHours")
    .populate({ path: "course", select: "_id" });
  const hours = passed
    .filter((enrollment) => enrollment.course)
    .reduce((sum, { creditHours }) => sum + creditHours, 0);
  await User.updateOne(
    { _id: student._id },
    { $set: { "studentProfile.completedCreditHours": hours } },
  );
  return hours;
};

const seedLailaPreferences = async (laila, currentTerm) => {
  const items = [];
  for (const [index, { courseCode, ...item }] of LAILA_PREFERENCES.items.entries()) {
    const extra = courseCode
      ? { course: (await findCourse(courseCode, laila.studentProfile.major))._id }
      : {};
    items.push({ ...item, ...extra, priority: index + 1 });
  }

  await SchedulingPreference.updateOne(
    { student: laila._id, term: currentTerm._id },
    {
      $set: { items, note: LAILA_PREFERENCES.note },
      $setOnInsert: { submittedAt: new Date() },
    },
    { upsert: true, runValidators: true },
  );
};

/** Adds Laila's transactions only while she has none, so re-running doesn't stack them. */
const seedLailaWallet = async (laila) => {
  if (await WalletTransaction.exists({ student: laila._id })) return false;
  for (const { type, amount, related } of LAILA_WALLET) {
    await recordTransaction({
      studentId: laila._id,
      type,
      amount,
      related: { model: related, id: new mongoose.Types.ObjectId() },
    });
  }
  return true;
};

const main = async () => {
  if (env.nodeEnv === "production") {
    throw new Error("Refusing to seed: NODE_ENV is production.");
  }

  await connectDB();
  const dbName = mongoose.connection.name;
  if (!dbName.toLowerCase().includes(REQUIRED_DB_NAME_PART)) {
    throw new Error(
      `Refusing to seed database "${dbName}": its name must contain "${REQUIRED_DB_NAME_PART}".`,
    );
  }
  console.log(`Seeding student records into: ${dbName}`);

  const admin = await User.findOne({ email: ADMIN_EMAIL }).select("_id");
  const currentTerm = await AcademicTerm.findOne({
    academicYear: MOCK_TERM.academicYear,
    season: MOCK_TERM.season,
  });
  if (!admin || !currentTerm) {
    throw new Error("Run `npm run seed` first: the administrator or the current term is missing.");
  }

  const coordinator = await User.findOne({ role: "COORDINATOR" }).select("_id");
  if (!coordinator) throw new Error("Run `npm run seed` first: no coordinator found.");

  const terms = { CURRENT: currentTerm };
  for (const [key, data] of Object.entries(PAST_TERMS)) {
    const { term, created } = await upsertTerm(data, admin._id);
    terms[key] = term;
    console.log(`Term ${data.season} ${data.academicYear}: ${created ? "created" : "already existed"}`);
  }

  for (const email of Object.keys(RECORDS)) {
    if (!(await User.exists({ email }))) throw new Error(`${email} not found. Run \`npm run seed\` first.`);
  }

  // Every advising student, including ones added after seed.js ran.
  const students = await User.find({
    role: "STUDENT",
    "studentProfile.studentType": "ADVISING",
  })
    .select("email studentProfile")
    .sort({ email: 1 });

  for (const [index, student] of students.entries()) {
    const { email } = student;
    const curriculum = await findCurriculum(student.studentProfile);
    const records =
      RECORDS[email] ??
      (SENIOR_OUTCOMES[email] ? generateSeniorRecords(student, curriculum) : generateRecords(student, curriculum));
    const count = await seedEnrollments(student, terms, records);
    console.log(`${email}: ${count} enrollments upserted${RECORDS[email] ? "" : " (generated)"}`);
    const hours = await syncCompletedHours(student);
    console.log(`${email}: completed hours set to ${hours}`);

    // The senior students get no removal requests: their failed courses are what the exit exam is for.
    const removals =
      REMOVAL_REQUESTS[email] ?? (SENIOR_OUTCOMES[email] ? [] : await generatedRemovals(student, index));
    if (removals.length > 0) {
      const added = await seedRemovalRequests(student, currentTerm, coordinator, removals);
      console.log(`${email}: ${added} mandatory removal requests upserted`);
    }

    if (email.startsWith("laila.")) {
      await seedLailaPreferences(student, currentTerm);
      console.log(`${email}: scheduling preferences upserted`);
      const added = await seedLailaWallet(student);
      console.log(`${email}: wallet transactions ${added ? "added" : "already there, skipped"}`);
    }
  }
};

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
