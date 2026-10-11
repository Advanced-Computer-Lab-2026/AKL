/**
 * @file seedStudentRecords.js
 * @description Dev data for the advising student's records, so their pages
 * have something to show: academic history and transcripts (Reqs 54-56),
 * mandatory-course candidates (61), scheduling preferences (57, 58) and the
 * wallet (89). Run `npm run seed` first (it creates the users, the current
 * term and the course catalogue).
 *
 * For the two seeded advising students:
 * - Youssef Ali (CS): two past terms of results, including a fail passed in
 *   the first makeup, a course still failed after both makeups and an
 *   unattended course. No preferences, so #57 can be tried from scratch.
 * - Laila Mahmoud (DMET): two past terms (a pass in the second makeup, a
 *   failed and an unattended course), submitted preferences and a few
 *   wallet transactions.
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

/** Past terms, so transcripts have whole years to show. Both end before the mock term starts. */
const PAST_TERMS = {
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

const seedEnrollments = async (student, terms) => {
  const major = student.studentProfile.major;
  let count = 0;

  for (const [code, termKey, status, results] of RECORDS[student.email]) {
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

  const terms = { CURRENT: currentTerm };
  for (const [key, data] of Object.entries(PAST_TERMS)) {
    const { term, created } = await upsertTerm(data, admin._id);
    terms[key] = term;
    console.log(`Term ${data.season} ${data.academicYear}: ${created ? "created" : "already existed"}`);
  }

  for (const email of Object.keys(RECORDS)) {
    const student = await User.findOne({ email }).select("email studentProfile");
    if (!student) throw new Error(`${email} not found. Run \`npm run seed\` first.`);
    const count = await seedEnrollments(student, terms);
    console.log(`${email}: ${count} enrollments upserted`);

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
