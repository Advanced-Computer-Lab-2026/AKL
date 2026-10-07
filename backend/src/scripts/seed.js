/**
 * @file seed.js
 * @description Idempotent development seed: `npm run seed`.
 * Upserts by email through document.save(), so the User model's validation
 * hooks (role/domain, advising rules) apply to seeded data too.
 * Refuses to run when NODE_ENV=production or when the connected database name
 * doesn't contain "test", so it can't write to a main database. Never prints passwords.
 */

const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const env = require("../config/env");
const connectDB = require("../config/db");
const {
  AcademicTerm,
  Course,
  CourseOffering,
  Schedule,
  User,
} = require("../models");
const {
  AdvisingStatus,
  PublicationStatus,
  Role,
} = require("../models/enums");
const {
  SEED_DATE,
  STAFF,
  ADVISORS,
  STUDENTS,
  MOCK_TERM,
  MOCK_COURSES,
  MOCK_SCHEDULES,
} = require("./seedData");

/** The seed only writes to a database whose name contains this (e.g. "test"). */
const REQUIRED_DB_NAME_PART = "test";
const BCRYPT_COST = 12;
const DEFAULT_SEED_PASSWORD = "Jadwal-Dev-2026!";

/**
 * Creates the user if the email is new, otherwise updates it in place.
 *
 * @param {Object} data - User fields (without passwordHash).
 * @param {string} password - Plain password to hash.
 * @returns {Promise<{ user: import("mongoose").Document, created: boolean }>}
 */
const upsertUser = async (data, password) => {
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const existing = await User.findOne({ email: data.email });
  const user = existing ?? new User();

  user.set({ isActive: true, ...data, passwordHash });
  await user.save();

  return { user, created: !existing };
};

/**
 * Mock registered courses (Req 32): a term, courses, one published offering
 * per course, and a schedule per student whose entries point at those
 * offerings. Students are looked up by email; users are never created or
 * changed here. Anything that already exists is left exactly as it is, so the
 * step is idempotent and never overwrites data it didn't create.
 *
 * @param {Object} people
 * @param {import("mongoose").Document} people.coordinator - `createdBy` of the term, courses and schedules.
 * @param {import("mongoose").Document} people.admin - `createdBy` of the offerings.
 * @param {Object<string, import("mongoose").Document>} people.advisorsByEmail
 * @returns {Promise<Object>} Counts of created and already-existing documents.
 */
const seedMockSchedules = async ({ coordinator, admin, advisorsByEmail }) => {
  const counts = { created: 0, existing: 0 };
  const note = (wasCreated) => {
    counts[wasCreated ? "created" : "existing"] += 1;
  };

  const students = {};
  for (const email of Object.keys(MOCK_SCHEDULES)) {
    const student = await User.findOne({ email, role: Role.STUDENT });
    if (!student) {
      throw new Error(
        `Mock schedules need student ${email}, but no such student exists. Run the user seed first.`,
      );
    }
    students[email] = student;
  }

  let term = await AcademicTerm.findOne({
    academicYear: MOCK_TERM.academicYear,
    season: MOCK_TERM.season,
  });
  note(!term);
  term ??= await AcademicTerm.create({ ...MOCK_TERM, createdBy: coordinator._id });

  const coursesByCode = {};
  const offeringsByCode = {};
  for (const data of MOCK_COURSES) {
    let course = await Course.findOne({
      code: data.code,
      recommendedSemester: data.recommendedSemester,
      majors: { $all: data.majors, $size: data.majors.length },
    });
    note(!course);
    course ??= await Course.create({ ...data, createdBy: coordinator._id });
    coursesByCode[data.code] = course;

    // ScheduleEntry requires an offering; no slots are needed for Req 32.
    let offering = await CourseOffering.findOne({
      course: course._id,
      term: term._id,
    });
    note(!offering);
    offering ??= await CourseOffering.create({
      course: course._id,
      term: term._id,
      publicationStatus: PublicationStatus.PUBLISHED,
      createdBy: admin._id,
    });
    offeringsByCode[data.code] = offering;
  }

  for (const [email, plan] of Object.entries(MOCK_SCHEDULES)) {
    const filter = { student: students[email]._id, term: term._id };
    const existing = await Schedule.findOne(filter);
    note(!existing);
    if (existing) continue;

    const entries = plan.courses.map((code) => {
      if (!coursesByCode[code]) {
        throw new Error(`Mock schedule for ${email} uses unknown course ${code}.`);
      }
      return {
        offering: offeringsByCode[code]._id,
        course: coursesByCode[code]._id,
      };
    });

    const processedBy = plan.processedByEmail
      ? advisorsByEmail[plan.processedByEmail]
      : null;

    await Schedule.create({
      ...filter,
      scheduleType: plan.scheduleType,
      workflowStatus: plan.workflowStatus,
      statusUpdatedAt: SEED_DATE,
      entries,
      createdBy: coordinator._id,
      ...(processedBy && { processedAt: SEED_DATE, processedBy: processedBy._id }),
    });
  }

  return counts;
};

const seed = async () => {
  if (env.nodeEnv === "production") {
    throw new Error("Refusing to seed: NODE_ENV is production.");
  }

  const password = env.seedPassword ?? DEFAULT_SEED_PASSWORD;
  const results = [];
  const record = ({ user, created }) => {
    results.push({
      email: user.email,
      role: user.role,
      type: user.studentProfile?.studentType ?? "-",
      active: user.isActive,
      action: created ? "created" : "updated",
    });
    return user;
  };

  await connectDB();

  const dbName = mongoose.connection.name;
  if (!dbName.toLowerCase().includes(REQUIRED_DB_NAME_PART)) {
    throw new Error(
      `Refusing to seed database "${dbName}". Point MONGODB_URI at your test database ` +
        `(its name must contain "${REQUIRED_DB_NAME_PART}"), e.g. ...mongodb.net/test`,
    );
  }
  console.log(`Seeding database: ${dbName}`);

  const staff = {};
  for (const data of STAFF) {
    staff[data.role] = record(await upsertUser(data, password));
  }

  const admin = staff[Role.ADMINISTRATOR];
  const coordinator = staff[Role.COORDINATOR];

  const advisorsByEmail = {};
  for (const data of ADVISORS) {
    const advisor = record(
      await upsertUser(
        {
          ...data,
          role: Role.ADVISOR,
          advisorProfile: {
            advisingStatus: AdvisingStatus.ACTIVE,
            addedAt: SEED_DATE,
            addedBy: admin._id,
          },
        },
        password,
      ),
    );
    advisorsByEmail[advisor.email] = advisor;
  }

  for (const { advisorEmail, studentProfile, ...data } of STUDENTS) {
    const advisor = advisorEmail ? advisorsByEmail[advisorEmail] : null;
    if (advisorEmail && !advisor) {
      throw new Error(`Unknown advisor ${advisorEmail} for ${data.email}`);
    }

    record(
      await upsertUser(
        {
          ...data,
          role: Role.STUDENT,
          studentProfile: {
            ...studentProfile,
            advisorHistory: advisor
              ? [
                  {
                    advisor: advisor._id,
                    assignedAt: SEED_DATE,
                    assignedBy: coordinator._id,
                  },
                ]
              : [],
          },
        },
        password,
      ),
    );
  }

  console.log(`Seeded ${results.length} users:`);
  console.table(results);

  const mock = await seedMockSchedules({ coordinator, admin, advisorsByEmail });
  console.log(
    `Mock term, courses, offerings and schedules: ${mock.created} created, ${mock.existing} already existed.`,
  );
  console.log(
    env.seedPassword
      ? "Password: the value of SEED_PASSWORD."
      : "Password: the development default (see README).",
  );
};

seed()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
