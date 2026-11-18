/**
 * @file seedSlotChanges.js
 * @description Dev command: adds slot-change requests (Reqs 43-48) for advising students whose
 * current-term schedule is Ready for Student Review, so the Advisor's and Coordinator's lists have
 * something to search, filter and decide. Additive and safe to repeat: a student who already has a
 * request this term is skipped. The one approved request goes through the real decision service, so
 * the schedule and the seat counts are consistent. Refuses to run in production or against a
 * database whose name doesn't contain "test" (the same rule as `npm run seed`).
 *
 * Needs the base data first: `npm run seed`.
 *
 * Usage (from backend/): npm run seed:slot-changes
 */

const mongoose = require("mongoose");
const env = require("../config/env");
const connectDB = require("../config/db");
const M = require("../models");
const E = require("../models/enums");
const { getCurrentTerm } = require("../utils/term");
const service = require("../services/slotChange.service");

const REQUIRED_DB_NAME_PART = "test";

/** What each student asks for. `approve` is decided through the service after it is created. */
const DEMO = Object.freeze([
  {
    email: "tamer.wael@student.guc.edu.eg",
    requests: [
      { code: "CSEN 501", type: "LECTURE", status: "PENDING", daysAgo: 1, note: "I work on Saturdays, a Sunday or Monday group would help." },
      { code: "MATH 501", type: "TUTORIAL", status: "PENDING", daysAgo: 2, note: "Please avoid Wednesday if possible." },
      { code: "CSEN 503", type: "LECTURE", status: "REJECTED", daysAgo: 5, responseNote: "This lecture group is fixed for your course." },
      { code: "CSEN 502", type: "TUTORIAL", status: "WITHDRAWN", daysAgo: 4 },
    ],
  },
  {
    email: "hoda.samy@student.guc.edu.eg",
    requests: [
      { code: "CSEN 502", type: "LECTURE", status: "PENDING", daysAgo: 1 },
      { code: "CSEN 505", type: "TUTORIAL", status: "PENDING", daysAgo: 3, note: "A later group, please." },
      { code: "CSEN 501", type: "TUTORIAL", status: "PENDING", daysAgo: 6, approve: "Moved to an earlier group as asked." },
    ],
  },
]);

const currentAdvisorOf = (student) =>
  (student.studentProfile?.advisorHistory ?? []).find((entry) => !entry.endedAt)?.advisor;

const daysAgo = (days) => new Date(Date.now() - days * 86400000);

const createRequest = async (student, schedule, term, advisorId, spec) => {
  const course = await M.Course.findOne({ code: spec.code, majors: student.studentProfile.major });
  const entry = course && schedule.entries.find((e) => String(e.course) === String(course._id));
  const currentSlot = entry?.[`${spec.type.toLowerCase()}Slot`];
  if (!currentSlot) {
    console.log(`  skipped ${spec.code} ${spec.type}: the schedule has no such slot`);
    return null;
  }
  const decided = spec.status === E.SlotChangeStatus.REJECTED;
  return M.SlotChangeRequest.create({
    student: student._id,
    term: term._id,
    schedule: schedule._id,
    course: course._id,
    offering: entry.offering,
    slotType: spec.type,
    currentSlot,
    note: spec.note,
    status: spec.status,
    statusUpdatedAt: daysAgo(spec.daysAgo - (decided ? 1 : 0)),
    createdAt: daysAgo(spec.daysAgo),
    ...(decided && { responseNote: spec.responseNote, decidedBy: advisorId, decidedAt: daysAgo(spec.daysAgo - 1) }),
  });
};

/** Approves with the first alternative the comparison allows. */
const approveFirstOption = async (advisor, request, note) => {
  const { comparison } = await service.detail(advisor, String(request._id));
  const option = comparison?.alternatives.find((alternative) => alternative.isSelectable);
  if (!option) {
    console.log("  no selectable alternative to approve, left pending");
    return;
  }
  await service.decide(advisor, String(request._id), {
    decision: E.SlotChangeStatus.APPROVED,
    replacementSlotId: option.id,
    note,
  });
};

const seedStudent = async (term, { email, requests }) => {
  const student = await M.User.findOne({ email });
  if (!student) return console.log(`${email}: not found, run npm run seed first`);
  const schedule = await M.Schedule.findOne({
    student: student._id,
    term: term._id,
    scheduleType: E.ScheduleType.ADVISING,
    workflowStatus: E.AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW,
  });
  if (!schedule) return console.log(`${email}: no Ready for Student Review schedule this term, skipped`);
  if (await M.SlotChangeRequest.exists({ student: student._id, term: term._id })) {
    return console.log(`${email}: already has requests, skipped`);
  }
  const advisorId = currentAdvisorOf(student);
  const advisor = advisorId && (await M.User.findById(advisorId));
  console.log(`${email}:`);
  for (const spec of requests) {
    const request = await createRequest(student, schedule, term, advisorId, spec);
    if (!request) continue;
    if (spec.approve && advisor) await approveFirstOption(advisor, request, spec.approve);
    console.log(`  ${spec.code} ${spec.type}: ${spec.approve ? "APPROVED" : spec.status}`);
  }
};

(async () => {
  try {
    if (env.nodeEnv === "production") throw new Error("Demo seeding is disabled in production.");
    await connectDB();
    const dbName = mongoose.connection.name;
    if (!dbName.toLowerCase().includes(REQUIRED_DB_NAME_PART)) {
      throw new Error(`Slot-change demo seed requires a database name containing "${REQUIRED_DB_NAME_PART}" (this one is "${dbName}").`);
    }
    console.log(`Database: ${dbName}`);
    await M.SlotChangeRequest.createIndexes();
    const term = await getCurrentTerm();
    for (const student of DEMO) await seedStudent(term, student);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
