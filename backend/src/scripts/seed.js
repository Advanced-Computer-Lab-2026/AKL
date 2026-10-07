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
const { User } = require("../models");
const { AdvisingStatus, Role } = require("../models/enums");
const { SEED_DATE, STAFF, ADVISORS, STUDENTS } = require("./seedData");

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
