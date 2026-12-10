/**
 * @file seedWinter2027.js
 * @description Test data for the automatic schedule generator: `npm run seed:winter2027` (after `npm run seed`).
 *
 * Creates the Winter 2027 term (academic year 2027-2028), a published offering for every course the Winter
 * 2026 seed has, and enough lecture / tutorial / lab slots to seat a pretend cohort of COHORT_SIZE students
 * per major and semester (20% of them advising). No cohort students are created: the cohort size is only
 * an input of the generator. A few real advising students (with failed courses) are added to try the
 * advising draft generator on.
 *
 * Test shortcut: the term starts in the past so it IS the "current term" every service works on, which
 * makes Winter 2026 the previous term in this database. Same guards as seed.js: never in production,
 * only on a database whose name contains "test". Idempotent.
 */

const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const env = require("../config/env");
const connectDB = require("../config/db");
const { AcademicTerm, Course, CourseEnrollment, CourseOffering, SlotGroup, User } = require("../models");
const {
  AcademicStanding,
  AdvisingReason,
  EnrollmentStatus,
  Major,
  PublicationStatus,
  Role,
  Season,
  StudentType,
} = require("../models/enums");
const { toTermDates } = require("../utils/termDates");
const { creditHoursOf } = require("../utils/creditHours");
const { MOCK_COURSES, MOCK_TERM, ADVISORS, SEED_DATE } = require("./seedData");
const { layoutCohortSlots } = require("./seedCatalogue");

const REQUIRED_DB_NAME_PART = "test";
const BCRYPT_COST = 12;
const DEFAULT_SEED_PASSWORD = "Jadwal-Dev-2026!";

/** Pretend students per major and semester; seats are seeded for all of them (normal and advising). */
const COHORT_SIZE = 600;

const WINTER_2027 = {
  academicYear: "2027-2028",
  season: Season.WINTER,
  ...toTermDates({
    termStart: "2026-12-01",
    termEnd: "2027-05-31",
    teachingStart: "2026-12-12",
    teachingEnd: "2027-05-15",
    advisingDeadline: "2027-03-01",
    swapDeadline: "2027-03-15",
  }),
};

/** Advising test students: [semester, failed courses taken from the earlier odd semesters]. */
const ADVISING_STUDENTS = [
  { semester: 3, failedFrom: [1, 1] },
  { semester: 5, failedFrom: [3, 1] },
  { semester: 7, failedFrom: [5, 3] },
];

const upsertStudent = async (data, password) => {
  const user = (await User.findOne({ email: data.email })) ?? new User();
  user.set({ isActive: true, ...data, passwordHash: await bcrypt.hash(password, BCRYPT_COST) });
  await user.save();
  return user;
};

const seedTerm = async (createdBy) => {
  const key = { academicYear: WINTER_2027.academicYear, season: WINTER_2027.season };
  return (await AcademicTerm.findOne(key)) ?? AcademicTerm.create({ ...WINTER_2027, createdBy });
};

/**
 * Offerings and slots. Slots follow the catalogue's pattern (a running index per semester and type spreads
 * them over the day / period grid, each type starting in another period), with as many per type as the
 * cohort needs: `need` slots per student, shared by every major the course belongs to.
 */
const seedOfferingsAndSlots = async (term, createdBy) => {
  const courses = [];
  for (const data of MOCK_COURSES) {
    const course = await Course.findOne({
      code: data.code,
      recommendedSemester: data.recommendedSemester,
      majors: { $all: data.majors, $size: data.majors.length },
    });
    if (!course) throw new Error(`Course ${data.code} is missing. Run "npm run seed" first.`);
    courses.push(course);
  }

  const offerings = new Map();
  for (const course of courses) {
    const offering = await CourseOffering.findOneAndUpdate(
      { course: course._id, term: term._id },
      { $setOnInsert: { publicationStatus: PublicationStatus.PUBLISHED, createdBy } },
      { upsert: true, returnDocument: "after" },
    );
    offerings.set(String(course._id), offering);
  }

  const existing = new Set(
    (await SlotGroup.find({ term: term._id }).select("offering type groupNumber").lean()).map(
      (s) => `${s.offering}|${s.type}|${s.groupNumber}`,
    ),
  );
  const laidOut = layoutCohortSlots(
    courses.map((c) => ({ ...c.toObject(), key: String(c._id) })),
    COHORT_SIZE,
    (key, type, groupNumber) => existing.has(`${offerings.get(key)._id}|${type}|${groupNumber}`),
  );
  const created = laidOut.map(({ key, ...slot }) => ({
    ...slot,
    offering: offerings.get(key)._id,
    term: term._id,
    assignedCount: 0,
  }));
  if (created.length) await SlotGroup.insertMany(created, { ordered: false });
  return { courses, offerings: offerings.size, slots: created.length };
};

/** Advising students with failed (mandatory) courses from earlier terms, assigned to the seeded advisors. */
const seedAdvisingStudents = async (courses, winter2026, password) => {
  const advisors = [];
  for (const { email } of ADVISORS) {
    const advisor = await User.findOne({ email, role: Role.ADVISOR });
    if (!advisor) throw new Error(`Advisor ${email} is missing. Run "npm run seed" first.`);
    advisors.push(advisor);
  }
  const coordinator = await User.findOne({ role: Role.COORDINATOR });

  let n = 0;
  for (const major of [Major.CS, Major.DMET]) {
    for (const { semester, failedFrom } of ADVISING_STUDENTS) {
      n += 1;
      const advisor = advisors[n % advisors.length];
      const student = await upsertStudent(
        {
          fullName: `Auto ${major} Semester ${semester}`,
          email: `auto.${major.toLowerCase()}.s${semester}@student.guc.edu.eg`,
          role: Role.STUDENT,
          studentProfile: {
            studentId: `77-${String(30000 + n)}`,
            studentType: StudentType.ADVISING,
            major,
            currentSemester: semester,
            gpa: 2.6,
            academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
            advisingReason: AdvisingReason.FAILED_COURSES,
            loginStreak: 0,
            lastLoginDate: null,
            advisorHistory: [{ advisor: advisor._id, assignedAt: SEED_DATE, assignedBy: coordinator._id }],
          },
        },
        password,
      );

      // Earlier-semester courses of the major: a few failed, the rest passed.
      const earlier = courses.filter((c) => c.majors.includes(major) && c.recommendedSemester < semester);
      const failed = new Set();
      for (const from of failedFrom) {
        const pick = earlier.find((c) => c.recommendedSemester === from && !failed.has(String(c._id)));
        if (pick) failed.add(String(pick._id));
      }
      for (const course of earlier) {
        await CourseEnrollment.updateOne(
          { student: student._id, course: course._id, term: winter2026._id },
          {
            $setOnInsert: {
              status: failed.has(String(course._id)) ? EnrollmentStatus.FAILED : EnrollmentStatus.PASSED,
              creditHours: creditHoursOf(course),
              results: [],
            },
          },
          { upsert: true },
        );
      }
    }
  }
  return n;
};

const seed = async () => {
  if (env.nodeEnv === "production") throw new Error("Refusing to seed: NODE_ENV is production.");
  await connectDB();
  const dbName = mongoose.connection.name;
  if (!dbName.toLowerCase().includes(REQUIRED_DB_NAME_PART)) {
    throw new Error(`Refusing to seed database "${dbName}": its name must contain "${REQUIRED_DB_NAME_PART}".`);
  }
  console.log(`Seeding database: ${dbName}`);

  const coordinator = await User.findOne({ role: Role.COORDINATOR });
  const winter2026 = await AcademicTerm.findOne({ academicYear: MOCK_TERM.academicYear, season: MOCK_TERM.season });
  if (!coordinator || !winter2026) throw new Error('Run "npm run seed" first: the coordinator and Winter 2026 are missing.');

  const term = await seedTerm(coordinator._id);
  const { courses, offerings, slots } = await seedOfferingsAndSlots(term, coordinator._id);
  const students = await seedAdvisingStudents(courses, winter2026, env.seedPassword ?? DEFAULT_SEED_PASSWORD);

  console.log(
    `Winter 2027 (${term.academicYear}): ${offerings} offerings, ${slots} new slots sized for ${COHORT_SIZE} students per major and semester, ` +
      `${students} advising students. Winter 2027 is now the current term.`,
  );
};

seed()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
