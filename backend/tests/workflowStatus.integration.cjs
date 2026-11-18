/**
 * Req 59: the schedule status staff see is calculated from the draft, pending approvals, the
 * payment choice and processing, never picked by hand. Checked on every screen's API (advising
 * list and details, the directory's list and details, the advising summary, the schedule view and
 * the coordinator dashboard) against a real replica set.
 *
 * Runs on a disposable MongoDB replica set from mongodb-memory-server (`npm run
 * test:workflow-status`), or on one named by INTEGRATION_MONGODB_URI whose database name contains
 * "integration-test": this suite empties every collection it can see.
 */
require("./setupEnv");
const { test, before: beforeAll, after: afterAll, beforeEach } = require("node:test");
const { expect } = require("expect");
const mongoose = require("mongoose");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const M = require("../src/models");
const app = require("../src/app");
const seed = require("../src/scripts/seedExtraHoursData");
const extraHours = require("../src/services/extraHours.service");
const { getPendingWorkDashboard } = require("../src/services/coordinatorDashboard.service");

let repl;
let f;

beforeAll(async () => {
  const uri = process.env.INTEGRATION_MONGODB_URI;
  if (uri) {
    if (!/integration-test/i.test(new URL(uri).pathname)) {
      throw new Error("INTEGRATION_MONGODB_URI must name a database containing 'integration-test'.");
    }
    await mongoose.connect(uri);
  } else {
    const { MongoMemoryReplSet } = require("mongodb-memory-server");
    repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(repl.getUri());
  }
  await Promise.all(Object.values(M).map((model) => model.init()));
});

afterAll(async () => {
  await mongoose.disconnect();
  if (repl) await repl.stop();
});

beforeEach(async () => {
  await Promise.all(Object.values(M).map((model) => model.deleteMany({})));
  f = await seed("Test-Status-2026!");
});

const auth = (user) => ({ Authorization: `Bearer ${jwt.sign({ sub: String(user._id) }, process.env.JWT_SECRET)}` });
const id = () => String(f.users.student._id);
const body = () => ({
  studentId: id(),
  termId: String(f.term._id),
  entries: [{ offering: String(f.extra.offering), lectureSlot: String(f.extra.lectureSlot) }],
  requestedHours: 3,
});
const get = (path, user) => request(app).get(path).set(auth(user));

/** The status every screen shows for the student, in one place. */
const shown = async () => {
  const detail = await get(`/api/advising-students/${id()}`, f.users.advisor);
  const list = await get("/api/advising-students?q=99-90001", f.users.advisor);
  const directory = await get(`/api/students/${id()}`, f.users.coordinator);
  const summary = await get(`/api/students/${id()}/advising-summary`, f.users.advisor);
  const schedule = await get(`/api/students/${id()}/schedule`, f.users.advisor);
  return {
    detail: detail.body.data.workflowStatus,
    list: list.body.data[0].workflowStatus,
    directory: directory.body.data.studentProfile.workflowStatus,
    summary: summary.body.data.schedule.workflowStatus,
    calculated: schedule.body.data.calculatedStatus,
    stored: schedule.body.data.workflowStatus,
    blockedBy: detail.body.data.blockingStep?.by,
  };
};
const everywhere = (status) => ({ detail: status, list: status, directory: status, summary: status, calculated: status });

test("a draft is a draft, and the stored status is what the edit rules keep using", async () => {
  expect(await shown()).toMatchObject({ ...everywhere("DRAFT"), stored: "DRAFT", blockedBy: "ADVISOR" });
});

test("a pending extra-hours approval shows as Pending approval everywhere, without changing the stored status", async () => {
  await extraHours.create(f.users.advisor, body());
  expect(await shown()).toMatchObject({ ...everywhere("PENDING_APPROVAL"), stored: "DRAFT", blockedBy: "COORDINATOR" });
  expect((await M.Schedule.findById(f.schedule._id)).workflowStatus).toBe("DRAFT");
});

test("the filters and the dashboard use the calculated status too", async () => {
  await extraHours.create(f.users.advisor, body());
  const byAdvisor = await get("/api/advising-students?scheduleStatus=PENDING_APPROVAL", f.users.advisor);
  expect(byAdvisor.body.data.map((row) => row.studentId)).toEqual(["99-90001"]);
  expect((await get("/api/advising-students?scheduleStatus=DRAFT", f.users.advisor)).body.data).toEqual([]);

  // The directory pages in the database, so its filter is an aggregation of the same rule.
  const directory = await get("/api/students?workflowStatus=PENDING_APPROVAL", f.users.coordinator);
  expect(directory.body.data.map((row) => row.studentProfile.studentId)).toEqual(["99-90001"]);
  expect((await get("/api/students?workflowStatus=DRAFT", f.users.coordinator)).body.data).toEqual([]);
  const byBlocker = await get("/api/students?blockingStep=COORDINATOR", f.users.coordinator);
  expect(byBlocker.body.data.map((row) => row.studentProfile.studentId)).toContain("99-90001");

  const dashboard = JSON.stringify(await getPendingWorkDashboard({}));
  expect(dashboard).toContain('"workflowStatus":"PENDING_APPROVAL"');
});

test("approval, then the payment choice, then payment: Awaiting payment choice, Deferred, back to a draft", async () => {
  const created = await extraHours.create(f.users.advisor, body());
  await extraHours.decide(f.users.coordinator, created._id, { decision: "APPROVED", note: "Checked" });
  expect(await shown()).toMatchObject({ ...everywhere("AWAITING_PAYMENT_CHOICE"), stored: "DRAFT", blockedBy: "STUDENT" });

  await extraHours.settle(f.users.student, created._id, "INSTALLMENT");
  expect(await shown()).toMatchObject({ ...everywhere("DEFERRED_TO_NEXT_INSTALLMENT"), stored: "DRAFT" });
});

test("paying from the wallet ends the wait: the draft is a draft again", async () => {
  const created = await extraHours.create(f.users.advisor, body());
  await extraHours.decide(f.users.coordinator, created._id, { decision: "APPROVED", note: "Checked" });
  await extraHours.settle(f.users.student, created._id, "WALLET");
  expect(await shown()).toMatchObject(everywhere("DRAFT"));
});

test("withdrawing or rejecting a request ends the wait too", async () => {
  const withdrawn = await extraHours.create(f.users.advisor, body());
  await extraHours.withdraw(f.users.advisor, withdrawn._id);
  expect(await shown()).toMatchObject(everywhere("DRAFT"));

  const rejected = await extraHours.create(f.users.advisor, body());
  expect((await shown()).detail).toBe("PENDING_APPROVAL");
  await extraHours.decide(f.users.coordinator, rejected._id, { decision: "REJECTED", note: "No" });
  expect(await shown()).toMatchObject(everywhere("DRAFT"));
});

test("once the schedule is released the stored status already says where it is", async () => {
  const created = await extraHours.create(f.users.advisor, body());
  await extraHours.decide(f.users.coordinator, created._id, { decision: "APPROVED", note: "Checked" });
  await extraHours.settle(f.users.student, created._id, "INSTALLMENT");
  await M.Schedule.updateOne({ _id: f.schedule._id }, { $set: { workflowStatus: "READY_FOR_STUDENT_REVIEW" } });
  expect(await shown()).toMatchObject(everywhere("READY_FOR_STUDENT_REVIEW"));
});

test("the last update time follows the request that changed the status", async () => {
  const before = (await get(`/api/advising-students/${id()}`, f.users.advisor)).body.data.lastUpdatedAt;
  await new Promise((resolve) => setTimeout(resolve, 25));
  const created = await extraHours.create(f.users.advisor, body());
  const after = (await get(`/api/advising-students/${id()}`, f.users.advisor)).body.data.lastUpdatedAt;
  expect(new Date(after).getTime()).toBeGreaterThan(new Date(before).getTime());
  const row = (await get("/api/students?workflowStatus=PENDING_APPROVAL", f.users.coordinator)).body.data[0];
  expect(new Date(row.studentProfile.lastUpdatedAt).getTime()).toBeGreaterThanOrEqual(new Date(created.updatedAt).getTime() - 1000);
});
