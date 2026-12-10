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
  SlotGroup,
  User,
  Instructor,
} = require("../models");
const {
  AdvisingStatus,
  PublicationStatus,
  Role,
  SlotType,
} = require("../models/enums");
const { dayKey, shiftDay } = require("../utils/loginStreak");
const {
  SEED_DATE,
  STAFF,
  ADVISORS,
  STUDENTS,
  MOCK_TERM,
  MOCK_COURSES,
  MOCK_SCHEDULES,
  MOCK_SLOTS,
  MOCK_SLOT_GROUP_DEFAULTS,
  INSTRUCTORS,
} = require("./seedData");

/** ScheduleEntry field that holds each slot type. */
const SLOT_FIELD_BY_TYPE = {
  [SlotType.LECTURE]: "lectureSlot",
  [SlotType.TUTORIAL]: "tutorialSlot",
  [SlotType.LAB]: "labSlot",
};
const seedSchedule = require("./seedSchedule");
const seedStudentNotifications = require("./seedStudentNotifications");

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
 * Mock registered courses and their slots (Reqs 32, 33): a term, courses, one
 * published offering per course, slot groups per offering, and a schedule per
 * student whose entries point at those offerings and slots. Students are looked
 * up by email; users are never created or changed here. Existing documents are
 * left as they are, with one exception: on the seed's OWN mock schedules (mock
 * students, mock term) empty slot fields are filled in. A slot that is already
 * set is never overwritten, and nothing is deleted. Each mock slot group's
 * assignedCount is SET (not incremented) to the number of mock schedules that
 * reference it, so re-running stays idempotent.
 *
 * @param {Object} people
 * @param {import("mongoose").Document} people.coordinator - `createdBy` of the term, courses and schedules.
 * @param {import("mongoose").Document} people.admin - `createdBy` of the offerings.
 * @param {Object<string, import("mongoose").Document>} people.advisorsByEmail
 * @returns {Promise<Object>} Counts of created / existing documents and filled slot fields.
 */
const seedMockSchedules = async ({ coordinator, admin, advisorsByEmail }) => {
  const counts = { created: 0, existing: 0, slotsFilled: 0 };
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
  term ??= await AcademicTerm.create({
    ...MOCK_TERM,
    createdBy: coordinator._id,
  });

  const coursesByCode = {};
  const offeringsByCode = {};
  for (const data of MOCK_COURSES) {
    let course = await Course.findOne({
      code: data.code,
      recommendedSemester: data.recommendedSemester,
      majors: { $all: data.majors, $size: data.majors.length },
    });
    note(!course);
    if (course) {
      course.set({ ...data, updatedBy: coordinator._id });
      await course.save();
      await Course.collection.updateOne({ _id: course._id }, { $unset: { creditHours: "" } });
    } else {
      course = await Course.create({ ...data, createdBy: coordinator._id });
    }
    coursesByCode[data.code] = course;

    // ScheduleEntry requires an offering.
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

  // Slot groups per mock offering, upserted by { offering, type, groupNumber }.
  const slotsByCode = {};
  for (const [code, slotsByType] of Object.entries(MOCK_SLOTS)) {
    const offering = offeringsByCode[code];
    if (!offering) throw new Error(`Mock slots use unknown course ${code}.`);
    slotsByCode[code] = {};

    for (const [type, data] of Object.entries(slotsByType)) {
      const { groupNumber, maxCapacity } = MOCK_SLOT_GROUP_DEFAULTS[type];
      const key = { offering: offering._id, type, groupNumber };
      let slotGroup = await SlotGroup.findOne(key);
      note(!slotGroup);
      slotGroup ??= await SlotGroup.create({
        ...key,
        ...data,
        term: term._id,
        maxCapacity,
        assignedCount: 0,
      });
      slotsByCode[code][type] = slotGroup;
    }
  }

  /** Fills ONLY empty slot fields of a mock schedule's entries; returns how many. */
  const fillEmptySlots = (scheduleDoc) => {
    let filled = 0;
    for (const entry of scheduleDoc.entries) {
      const code = Object.keys(coursesByCode).find(
        (candidate) =>
          String(coursesByCode[candidate]._id) === String(entry.course),
      );
      for (const [type, slotGroup] of Object.entries(slotsByCode[code] ?? {})) {
        const field = SLOT_FIELD_BY_TYPE[type];
        if (!entry[field]) {
          entry[field] = slotGroup._id;
          filled += 1;
        }
      }
    }
    return filled;
  };

  for (const [email, plan] of Object.entries(MOCK_SCHEDULES)) {
    const filter = { student: students[email]._id, term: term._id };
    const existing = await Schedule.findOne(filter);
    note(!existing);
    if (existing) {
      const filled = fillEmptySlots(existing);
      if (filled > 0) {
        await existing.save();
        counts.slotsFilled += filled;
      }
      continue;
    }

    const entries = plan.courses.map((code) => {
      if (!coursesByCode[code]) {
        throw new Error(
          `Mock schedule for ${email} uses unknown course ${code}.`,
        );
      }
      return {
        offering: offeringsByCode[code]._id,
        course: coursesByCode[code]._id,
      };
    });

    const processedBy = plan.processedByEmail
      ? advisorsByEmail[plan.processedByEmail]
      : null;

    // statusUpdatedAt is set by the Schedule model when the schedule is saved,
    // and the blocking step is derived from workflowStatus: neither is set here.
    const created = new Schedule({
      ...filter,
      scheduleType: plan.scheduleType,
      workflowStatus: plan.workflowStatus,
      entries,
      createdBy: coordinator._id,
      ...(processedBy && {
        processedAt: new Date(),
        processedBy: processedBy._id,
      }),
    });
    counts.slotsFilled += fillEmptySlots(created);
    await created.save();
  }

  // assignedCount = number of mock schedules referencing each mock slot (SET, not $inc).
  const mockSchedules = await Schedule.find({
    term: term._id,
    student: { $in: Object.values(students).map((student) => student._id) },
  }).lean();
  const references = new Map();
  for (const mockSchedule of mockSchedules) {
    for (const entry of mockSchedule.entries) {
      for (const field of Object.values(SLOT_FIELD_BY_TYPE)) {
        if (entry[field]) {
          const id = String(entry[field]);
          references.set(id, (references.get(id) ?? 0) + 1);
        }
      }
    }
  }
  for (const slotsByType of Object.values(slotsByCode)) {
    for (const slotGroup of Object.values(slotsByType)) {
      await SlotGroup.updateOne(
        { _id: slotGroup._id },
        { $set: { assignedCount: references.get(String(slotGroup._id)) ?? 0 } },
        { runValidators: true },
      );
    }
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

  const today = dayKey();
  for (const { advisorEmail, streak, studentProfile, ...data } of STUDENTS) {
    const advisor = advisorEmail ? advisorsByEmail[advisorEmail] : null;
    if (advisorEmail && !advisor) {
      throw new Error(`Unknown advisor ${advisorEmail} for ${data.email}`);
    }
    const loginStreak = streak?.days ?? 0;
    const lastLoginDate =
      streak && streak.days > 0
        ? shiftDay(today, -(streak.daysAgo ?? 0))
        : null;

    record(
      await upsertUser(
        {
          ...data,
          role: Role.STUDENT,
          studentProfile: {
            ...studentProfile,
            loginStreak,
            lastLoginDate,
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

  for (const inst of INSTRUCTORS) {
    await Instructor.updateOne(
      { fullName: inst.fullName },
      { $set: inst },
      { upsert: true }
    );
  }

  console.log(`Seeded ${results.length} users:`);
  console.table(results);

  const mock = await seedMockSchedules({ coordinator, admin, advisorsByEmail });
  console.log(
    `Mock term, courses, offerings, slot groups and schedules: ${mock.created} created, ${mock.existing} already existed; ${mock.slotsFilled} empty slot fields filled.`,
  );

  // After the mock term, courses and offerings exist: the catalogue builds on them.
  await seedSchedule(coordinator);

  const notifStats = await seedStudentNotifications();
  console.log(
    `Student notifications: Sara (${notifStats.sara.created} created, ${notifStats.sara.existing} existed); Youssef (${notifStats.youssef.created} created, ${notifStats.youssef.existing} existed).`,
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
