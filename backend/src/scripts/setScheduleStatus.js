/**
 * @file setScheduleStatus.js
 * @description Dev command: move a student's CURRENT-term schedule to another
 * workflow status through scheduleWorkflow.service.js (document.save), so the
 * "last updated" time (statusUpdatedAt) and the derived blocking step change
 * with it, unlike editing in Compass. The change is recorded in activityLogs
 * the way the app records one. Same safety rule as the seed: refuses to run in
 * production or against a database whose name doesn't contain "test".
 *
 * Sprint 1 has no accept / approve / pay / process steps yet, so this is how to
 * put an advising schedule in a later status (e.g. PROCESSED) for testing. It
 * changes the status only: it does not take seats in the slot groups, which
 * real processing will do.
 *
 * Usage (from backend/):
 *   npm run schedule:status -- --email ali.mansour@student.guc.edu.eg --status PROCESSED
 *   npm run schedule:status -- --email ali.mansour@student.guc.edu.eg --status PROCESSED --dry-run
 *
 * --status   a status valid for the schedule's type (AdvisingWorkflowStatus or
 *            NormalWorkflowStatus), e.g. PROCESSED
 * --by       optional staff email recorded as who made the change; defaults to
 *            the student's current advisor
 * --dry-run  show what would change and save nothing
 */

const mongoose = require("mongoose");
const env = require("../config/env");
const connectDB = require("../config/db");
const { ActivityLog, Schedule, User } = require("../models");
const { AdvisingWorkflowStatus } = require("../models/enums");
const { changeWorkflowStatus } = require("../services/scheduleWorkflow.service");
const { getCurrentTerm } = require("../utils/term");

const REQUIRED_DB_NAME_PART = "test";

const readArgs = (argv) => {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith("--")) continue;
    const key = argv[i].slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) {
      args[key] = true; // a flag such as --dry-run
    } else {
      args[key] = next;
      i += 1;
    }
  }
  return args;
};

/** The staff member recorded as making the change: --by, else the student's current advisor. */
const findActor = async (byEmail, student) => {
  if (byEmail) {
    const actor = await User.findOne({ email: byEmail.toLowerCase() })
      .select("_id fullName email role")
      .lean();
    if (!actor || actor.role === "STUDENT") throw new Error(`No staff user with email ${byEmail}.`);
    return actor;
  }
  const current = (student.studentProfile?.advisorHistory ?? []).find((entry) => !entry.endedAt);
  if (!current) {
    throw new Error("The student has no current advisor. Pass --by <staff email> to record who made the change.");
  }
  return User.findById(current.advisor).select("_id fullName email role").lean();
};

const main = async () => {
  const args = readArgs(process.argv.slice(2));
  if (typeof args.email !== "string" || typeof args.status !== "string") {
    throw new Error(
      "Usage: npm run schedule:status -- --email <student email> --status <e.g. PROCESSED> [--by <staff email>] [--dry-run]",
    );
  }
  if (env.nodeEnv === "production") throw new Error("Refusing to run: NODE_ENV is production.");

  await connectDB();
  const dbName = mongoose.connection.name;
  if (!dbName.toLowerCase().includes(REQUIRED_DB_NAME_PART)) {
    throw new Error(`Refusing to write to database "${dbName}" (its name must contain "${REQUIRED_DB_NAME_PART}").`);
  }

  const student = await User.findOne({ email: args.email.toLowerCase(), role: "STUDENT" })
    .select("_id fullName studentProfile.advisorHistory")
    .lean();
  if (!student) throw new Error(`No student with email ${args.email}.`);

  const term = await getCurrentTerm();
  if (!term) throw new Error("There is no current term, so there is no schedule to change.");

  // A document, not a lean object, so changeWorkflowStatus can save it through the model hook.
  const schedule = await Schedule.findOne({ student: student._id, term: term._id });
  if (!schedule) {
    throw new Error(`${student.fullName} has no schedule this term. Create one in the app first (a draft or an assigned template).`);
  }

  const actor = await findActor(args.by, student);
  const from = schedule.workflowStatus;
  const to = args.status.toUpperCase();

  if (to === AdvisingWorkflowStatus.PROCESSED) {
    schedule.processedAt = new Date();
    schedule.processedBy = actor._id;
  }

  if (args["dry-run"]) {
    console.log(`[dry run] ${student.fullName} (${schedule.scheduleType}): ${from} -> ${to}, recorded as ${actor.fullName}. Nothing saved.`);
    return;
  }

  // Validates that the status belongs to this schedule's type, then saves.
  await changeWorkflowStatus(schedule, to, actor);
  await ActivityLog.create({
    actor: actor._id,
    actorSnapshot: { fullName: actor.fullName, email: actor.email, role: actor.role },
    action: "WORKFLOW_STATUS_CHANGED",
    entityType: "schedules",
    entityId: schedule._id,
    student: student._id,
    term: term._id,
    details: { from, to, source: "dev command" },
  });

  console.log(
    `${student.fullName}: ${from} -> ${schedule.workflowStatus} (last updated ${schedule.statusUpdatedAt.toISOString()}, recorded as ${actor.fullName}).`,
  );
};

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
