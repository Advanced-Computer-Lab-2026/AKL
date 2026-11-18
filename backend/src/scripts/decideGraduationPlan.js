/**
 * @file decideGraduationPlan.js
 * @description Dev command: accept or reject a student's SUBMITTED graduation
 * plan as a coordinator (Req 113), through graduationPlan.service.js. The
 * coordinator screens (Reqs 110-113) aren't built yet, so this is how to reach
 * the Accepted and Rejected states for testing. Same safety rule as the seed:
 * refuses to run in production or against a database whose name doesn't
 * contain "test".
 *
 * Usage (from backend/):
 *   npm run plan:decide -- --email lina@student.guc.edu.eg --outcome ACCEPTED
 *   npm run plan:decide -- --email lina@student.guc.edu.eg --outcome REJECTED --note "Move CSEN 1003 to Spring."
 *
 * --outcome  ACCEPTED or REJECTED
 * --note     the coordinator's response note (required to reject)
 * --by       optional coordinator email; defaults to the first coordinator
 */

const mongoose = require("mongoose");
const env = require("../config/env");
const connectDB = require("../config/db");
const { GraduationPlan, User } = require("../models");
const { GraduationPlanStatus, Role } = require("../models/enums");
const { decidePlan } = require("../services/graduationPlan.service");

const REQUIRED_DB_NAME_PART = "test";

const readArgs = (argv) => {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith("--")) continue;
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) {
      args[argv[i].slice(2)] = true;
    } else {
      args[argv[i].slice(2)] = next;
      i += 1;
    }
  }
  return args;
};

const main = async () => {
  const args = readArgs(process.argv.slice(2));
  const outcome = typeof args.outcome === "string" ? args.outcome.toUpperCase() : "";
  if (typeof args.email !== "string" || !["ACCEPTED", "REJECTED"].includes(outcome)) {
    throw new Error(
      'Usage: npm run plan:decide -- --email <student email> --outcome ACCEPTED|REJECTED [--note "..."] [--by <coordinator email>]',
    );
  }
  if (env.nodeEnv === "production") throw new Error("Refusing to run: NODE_ENV is production.");

  await connectDB();
  const dbName = mongoose.connection.name;
  if (!dbName.toLowerCase().includes(REQUIRED_DB_NAME_PART)) {
    throw new Error(`Refusing to write to database "${dbName}" (its name must contain "${REQUIRED_DB_NAME_PART}").`);
  }

  const student = await User.findOne({ email: args.email.toLowerCase(), role: Role.STUDENT }).select("_id fullName").lean();
  if (!student) throw new Error(`No student with email ${args.email}.`);
  const coordinator = await User.findOne(
    typeof args.by === "string" ? { email: args.by.toLowerCase(), role: Role.COORDINATOR } : { role: Role.COORDINATOR },
  )
    .select("_id fullName")
    .lean();
  if (!coordinator) throw new Error("No coordinator found. Pass --by <coordinator email>.");

  const plan = await GraduationPlan.findOne({ student: student._id, status: GraduationPlanStatus.SUBMITTED })
    .select("_id")
    .lean();
  if (!plan) throw new Error(`${student.fullName} has no submitted graduation plan.`);

  const { plan: decided } = await decidePlan(coordinator, plan._id, {
    outcome,
    note: typeof args.note === "string" ? args.note : "",
  });
  console.log(`${student.fullName}: plan ${outcome.toLowerCase()} by ${coordinator.fullName}; status is now ${decided.status}.`);
};

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
