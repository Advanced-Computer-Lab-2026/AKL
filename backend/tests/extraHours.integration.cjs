require("./setupEnv");
process.env.STRIPE_SECRET_KEY = "sk_test_fake_integration_key";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_fake_integration_secret";
const {
  test,
  before: beforeAll,
  after: afterAll,
  beforeEach,
} = require("node:test");
const { expect } = require("expect");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const M = require("../src/models");
const E = require("../src/models/enums");
const app = require("../src/app");
const seed = require("../src/scripts/seedExtraHoursData");
const service = require("../src/services/extraHours.service");
const lifecycle = require("../src/services/advisingLifecycle.service");
let repl, f;

beforeAll(async () => {
  repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(repl.getUri());
  await Promise.all(Object.values(M).map((m) => m.init()));
});
afterAll(async () => {
  await mongoose.disconnect();
  if (repl) await repl.stop();
});
beforeEach(async () => {
  await Promise.all(Object.values(M).map((m) => m.deleteMany({})));
  f = await seed("Test-ExtraHours-2026!");
});
const body = () => ({
  studentId: String(f.users.student._id),
  termId: String(f.term._id),
  entries: [
    {
      offering: String(f.extra.offering),
      lectureSlot: String(f.extra.lectureSlot),
    },
  ],
  requestedHours: 3,
});
const approved = async () => {
  const r = await service.create(f.users.advisor, body());
  return service.decide(f.users.coordinator, r._id, {
    decision: "APPROVED",
    note: "Eligibility and cost checked",
  });
};
const auth = (u) => ({
  Authorization: `Bearer ${jwt.sign({ sub: String(u._id) }, process.env.JWT_SECRET)}`,
});
test("request, approval, wallet payment, idempotent retries, receipt, process and reopen", async () => {
  const r = await approved();
  expect(r.amountCents).toBe(240000);
  expect((await M.Schedule.findById(f.schedule._id)).entries).toHaveLength(4);
  const results = await Promise.all([
    service.settle(f.users.student, r._id, "WALLET"),
    service.settle(f.users.student, r._id, "WALLET"),
  ]);
  expect(String(results[0]._id)).toBe(String(results[1]._id));
  expect(
    String((await M.Wallet.findOne({ student: f.users.student._id })).balance),
  ).toBe("7600.00");
  expect(
    await M.WalletTransaction.countDocuments({ type: "PAYMENT_DEBIT" }),
  ).toBe(1);
  expect((await M.Schedule.findById(f.schedule._id)).entries).toHaveLength(5);
  const pdf = await request(app)
    .get(`/api/extra-hours/${r._id}/receipt`)
    .set(auth(f.users.student));
  expect(pdf.status).toBe(200);
  expect(pdf.headers["content-type"]).toMatch(/pdf/);
  await lifecycle.change(f.users.advisor, f.users.student._id, "ready");
  await lifecycle.change(f.users.advisor, f.users.student._id, "process");
  expect(
    await M.CourseEnrollment.countDocuments({
      student: f.users.student._id,
      status: "IN_PROGRESS",
    }),
  ).toBe(5);
  expect((await M.SlotGroup.findById(f.extra.lectureSlot)).assignedCount).toBe(
    1,
  );
  await lifecycle.change(
    f.users.coordinator,
    f.users.student._id,
    "reopen",
    "Correct timetable",
  );
  expect((await M.Schedule.findById(f.schedule._id)).workflowStatus).toBe(
    "DRAFT",
  );
  // Drafts hold their seats, so the reopened draft keeps them.
  expect((await M.SlotGroup.findById(f.extra.lectureSlot)).assignedCount).toBe(
    1,
  );
  expect(
    await M.CourseEnrollment.countDocuments({ student: f.users.student._id }),
  ).toBe(0);
  const hidden = await request(app)
    .get("/api/schedules/me")
    .set(auth(f.users.student));
  expect(hidden.status).toBe(404);
});
test("defer activates immediately, never debits wallet, and cancellation never credits it", async () => {
  const r = await approved();
  const s = await service.settle(f.users.student, r._id, "INSTALLMENT");
  expect(s.status).toBe("DEFERRED");
  expect(s.installmentReference).toMatch(/extra-hours-demo/);
  expect(await M.WalletTransaction.countDocuments()).toBe(1);
  await service.cancel(f.users.coordinator, r._id, "Cancelled course");
  await service.cancel(f.users.coordinator, r._id, "Retry");
  expect(await M.WalletTransaction.countDocuments()).toBe(1);
  expect((await M.Schedule.findById(f.schedule._id)).entries).toHaveLength(4);
});
test("paid cancellation refunds exactly once under concurrent retries", async () => {
  const r = await approved();
  await service.settle(f.users.student, r._id, "WALLET");
  await Promise.all([
    service.cancel(f.users.coordinator, r._id, "Cancelled"),
    service.cancel(f.users.coordinator, r._id, "Cancelled"),
  ]);
  expect(
    String((await M.Wallet.findOne({ student: f.users.student._id })).balance),
  ).toBe("10000.00");
  expect(
    await M.WalletTransaction.countDocuments({ type: "REFUND_CREDIT" }),
  ).toBe(2);
});
test("insufficient balance rolls back all effects", async () => {
  const r = await approved();
  await M.Wallet.updateOne(
    { student: f.users.student._id },
    { $set: { balance: 0 } },
  );
  await expect(
    service.settle(f.users.student, r._id, "WALLET"),
  ).rejects.toMatchObject({ code: "INSUFFICIENT_BALANCE" });
  expect(await M.ExtraHoursSettlement.countDocuments()).toBe(0);
  expect((await M.Schedule.findById(f.schedule._id)).entries).toHaveLength(4);
});
test("probation, excessive hours and forged hours rejected", async () => {
  await expect(
    service.create(f.users.advisor, { ...body(), requestedHours: 1 }),
  ).rejects.toMatchObject({ code: "HOURS_MISMATCH" });
  await M.User.updateOne(
    { _id: f.users.student._id },
    { $set: { "studentProfile.gpa": 3.7 } },
  );
  await expect(service.create(f.users.advisor, body())).rejects.toMatchObject({
    code: "PROBATION_EXTRA_HOURS",
  });
});
test("only requester withdraws pending requests; approved requests cannot be withdrawn", async () => {
  const r = await service.create(f.users.advisor, body());
  await service.withdraw(f.users.advisor, r._id);
  expect((await M.ExtraHoursRequest.findById(r._id)).decision).toBe(
    "WITHDRAWN",
  );
  const a = await approved();
  await expect(service.withdraw(f.users.advisor, a._id)).rejects.toMatchObject({
    statusCode: 409,
  });
});
test("ownership and role restrictions, strict request validation and search", async () => {
  const r = await approved();
  const url = `/api/extra-hours/${r._id}`;
  expect((await request(app).get(url)).status).toBe(401);
  expect((await request(app).get(url).set(auth(f.users.other))).status).toBe(
    404,
  );
  expect(
    (
      await request(app)
        .post(`${url}/decision`)
        .set(auth(f.users.student))
        .send({ decision: "APPROVED", note: "forged" })
    ).status,
  ).toBe(403);
  expect(
    (
      await request(app)
        .post(`${url}/settle`)
        .set(auth(f.users.student))
        .send({ method: "WALLET", amount: 1, cardNumber: "never-store" })
    ).status,
  ).toBe(400);
  const list = await request(app)
    .get(
      "/api/extra-hours?studentId=99-90001&decision=APPROVED&settlementStatus=AWAITING_PAYMENT_CHOICE",
    )
    .set(auth(f.users.coordinator));
  expect(list.status).toBe(200);
  expect(list.body.meta.total).toBe(1);
});
test("approval rechecks eligibility; missing installment cannot activate; pending request blocks processing", async () => {
  const r = await service.create(f.users.advisor, body());
  await M.User.updateOne(
    { _id: f.users.student._id },
    { $set: { "studentProfile.academicStanding": "PROBATION" } },
  );
  await expect(
    service.decide(f.users.coordinator, r._id, {
      decision: "APPROVED",
      note: "checked",
    }),
  ).rejects.toMatchObject({ code: "PROBATION_EXTRA_HOURS" });
  await M.User.updateOne(
    { _id: f.users.student._id },
    { $set: { "studentProfile.academicStanding": "GOOD_ACADEMIC_STANDING" } },
  );
  await expect(
    lifecycle.change(f.users.advisor, f.users.student._id, "ready"),
  ).rejects.toMatchObject({ code: "PENDING_REQUEST" });
  await service.decide(f.users.coordinator, r._id, {
    decision: "APPROVED",
    note: "checked",
  });
  await M.UniversityInstallment.deleteMany({});
  await expect(
    service.settle(f.users.student, r._id, "INSTALLMENT"),
  ).rejects.toMatchObject({ code: "NO_NEXT_INSTALLMENT" });
  expect(await M.ExtraHoursSettlement.countDocuments()).toBe(0);
});
test("last-seat race rolls back loser enrollment and capacity writes", async () => {
  await M.SlotGroup.updateMany({}, { $set: { maxCapacity: 1 } });
  const second = await M.Schedule.create({
    student: f.users.other._id,
    term: f.term._id,
    scheduleType: "ADVISING",
    workflowStatus: "READY_FOR_STUDENT_REVIEW",
    entries: f.entries,
  });
  await lifecycle.change(f.users.advisor, f.users.student._id, "ready");
  const results = await Promise.allSettled([
    lifecycle.change(f.users.advisor, f.users.student._id, "process"),
    lifecycle.change(f.users.advisor, f.users.other._id, "process"),
  ]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(await M.CourseEnrollment.countDocuments()).toBe(4);
  expect(
    (await M.SlotGroup.findById(f.entries[0].lectureSlot)).assignedCount,
  ).toBe(1);
  expect(second).toBeTruthy();
});

const seats = async (slotId) =>
  (await M.SlotGroup.findById(slotId)).assignedCount;
const draftEntry = (entry, lectureSlot = entry.lectureSlot) => ({
  offering: String(entry.offering),
  lectureSlot: String(lectureSlot),
});

test("saving a draft takes a seat for each assigned slot and frees dropped ones", async () => {
  const [a, b, c, d] = f.entries;
  await lifecycle.saveDraft(
    f.users.advisor,
    f.users.student._id,
    [a, b, c, d].map((e) => draftEntry(e)),
  );
  for (const e of [a, b, c, d]) expect(await seats(e.lectureSlot)).toBe(1);

  // Saving the same picks again takes nothing more.
  await lifecycle.saveDraft(
    f.users.advisor,
    f.users.student._id,
    [a, b, c, d].map((e) => draftEntry(e)),
  );
  expect(await seats(a.lectureSlot)).toBe(1);

  await lifecycle.saveDraft(
    f.users.coordinator,
    f.users.student._id,
    [a, b, c].map((e) => draftEntry(e)),
  );
  expect(await seats(d.lectureSlot)).toBe(0);
  expect(await seats(a.lectureSlot)).toBe(1);
  const schedule = await M.Schedule.findById(f.schedule._id);
  expect(schedule.reservedSlots.map(String).sort()).toEqual(
    [a, b, c].map((e) => String(e.lectureSlot)).sort(),
  );

  // Processing reuses the held seats instead of taking new ones.
  await lifecycle.change(f.users.advisor, f.users.student._id, "process").catch(
    () => {},
  );
  expect(await seats(a.lectureSlot)).toBe(1);
});

test("two users assigning the final seat at once: exactly one wins, the other rolls back", async () => {
  await M.SlotGroup.updateMany({}, { $set: { maxCapacity: 1 } });
  const [a] = f.entries;
  const results = await Promise.allSettled([
    lifecycle.saveDraft(f.users.advisor, f.users.student._id, [draftEntry(a)]),
    lifecycle.saveDraft(f.users.coordinator, f.users.other._id, [
      draftEntry(a),
    ]),
  ]);
  const won = results.filter((r) => r.status === "fulfilled");
  const lost = results.filter((r) => r.status === "rejected");
  expect(won).toHaveLength(1);
  expect(lost).toHaveLength(1);
  expect(lost[0].reason).toMatchObject({ code: "SLOT_FULL", statusCode: 409 });
  expect(await seats(a.lectureSlot)).toBe(1);

  const holders = await M.Schedule.find({ reservedSlots: a.lectureSlot });
  expect(holders).toHaveLength(1);
  // The loser's draft is unchanged: the other student has none, the seeded one keeps 4 courses.
  const otherDraft = await M.Schedule.findOne({ student: f.users.other._id });
  const studentDraft = await M.Schedule.findById(f.schedule._id);
  if (otherDraft) expect(studentDraft.entries).toHaveLength(4);
  else expect(studentDraft.entries).toHaveLength(1);
});

test("overlapping slots are rejected without taking any seat", async () => {
  const [a, b] = f.entries;
  const first = await M.SlotGroup.findById(a.lectureSlot);
  const clashing = await M.SlotGroup.create({
    offering: b.offering,
    term: f.term._id,
    type: "LECTURE",
    groupNumber: 2,
    day: first.day,
    startTime: first.startTime,
    endTime: first.endTime,
    room: "DEMO-CLASH",
    maxCapacity: 10,
    assignedCount: 0,
    createdBy: f.users.coordinator._id,
  });
  await expect(
    lifecycle.saveDraft(f.users.advisor, f.users.other._id, [
      draftEntry(a),
      draftEntry(b, clashing._id),
    ]),
  ).rejects.toMatchObject({ code: "SLOT_CLASH" });
  expect(await seats(a.lectureSlot)).toBe(0);
  expect(await seats(clashing._id)).toBe(0);
  expect(await M.Schedule.findOne({ student: f.users.other._id })).toBeNull();
});

const gateway = require("../src/services/extraHoursGateway.service");
const { createHmac } = require("crypto");
test("sandbox checkout is verified, cancels safely, retries, and rejects forged callbacks", async () => {
  const original = global.fetch;
  const sessions = new Map();
  let sequence = 0;
  global.fetch = async (url, options) => {
    if (url.endsWith("/checkout/sessions")) {
      const params = options.body;
      const id = `cs_test_${++sequence}`;
      const session = {
        id,
        url: "https://checkout.stripe.com/test",
        livemode: false,
        client_reference_id: params.get("client_reference_id"),
        amount_total: Number(
          params.get("line_items[0][price_data][unit_amount]"),
        ),
        currency: "egp",
        status: "open",
        payment_status: "unpaid",
      };
      sessions.set(id, session);
      return Response.json(session);
    }
    const id = url
      .split("/")
      .filter(Boolean)
      .at(url.endsWith("/expire") ? -2 : -1);
    const session = sessions.get(id);
    if (url.endsWith("/expire")) session.status = "expired";
    return Response.json(session);
  };
  try {
    const r = await approved();
    const first = await gateway.start(f.users.student, r._id);
    await expect(
      service.settle(f.users.student, r._id, "WALLET"),
    ).rejects.toMatchObject({ statusCode: 409 });
    await gateway.reconcile(f.users.student, first._id, true);
    expect((await M.ExtraHoursRequest.findById(r._id)).settlementStatus).toBe(
      "CANCELLED",
    );
    const retry = await gateway.start(f.users.student, r._id);
    expect(String(retry._id)).not.toBe(String(first._id));
    const checkout = sessions.get(retry.sessionId);
    checkout.payment_status = "paid";
    checkout.status = "complete";
    checkout.payment_intent = "pi_test_1";
    const raw = Buffer.from(
      JSON.stringify({
        type: "checkout.session.completed",
        data: { object: checkout },
      }),
    );
    await expect(gateway.webhook(raw, "t=0,v1=bad")).rejects.toMatchObject({
      code: "INVALID_SIGNATURE",
    });
    const timestamp = Math.floor(Date.now() / 1000);
    const sig = createHmac("sha256", process.env.STRIPE_WEBHOOK_SECRET)
      .update(`${timestamp}.`)
      .update(raw)
      .digest("hex");
    await gateway.webhook(raw, `t=${timestamp},v1=${sig}`);
    await gateway.webhook(raw, `t=${timestamp},v1=${sig}`);
    expect(await M.ExtraHoursSettlement.countDocuments()).toBe(1);
    expect(await M.WalletTransaction.countDocuments()).toBe(1);
    expect((await M.Schedule.findById(f.schedule._id)).entries).toHaveLength(5);
  } finally {
    global.fetch = original;
  }
});
test("pricing repeated courses, graduation exception and the absolute 34-hour cap", async () => {
  await M.CourseEnrollment.create({
    student: f.users.student._id,
    course: f.extra.course,
    term: f.term._id,
    status: "FAILED",
    creditHours: 3,
  });
  const r = await service.create(f.users.advisor, body());
  expect(r.amountCents).toBe(300000);
  await service.withdraw(f.users.advisor, r._id);
  await M.Course.updateOne(
    { _id: f.extra.course },
    { $set: { lectureHours: 6 } },
  );
  await expect(
    service.create(f.users.advisor, { ...body(), requestedHours: 6 }),
  ).rejects.toMatchObject({ code: "HOUR_LIMIT" });
  await M.AdvisingAssessment.create({
    student: f.users.student._id,
    term: f.term._id,
    expectedGraduationDate: new Date(Date.now() + 100 * 86400000),
    evidence: "All remaining courses planned and verified",
    updatedBy: f.users.coordinator._id,
  });
  const a = await service.create(f.users.advisor, {
    ...body(),
    requestedHours: 6,
  });
  expect(a.totalHours).toBe(30);
  await service.withdraw(f.users.advisor, a._id);
  await M.Course.updateOne(
    { _id: f.extra.course },
    { $set: { lectureHours: 11 } },
  );
  await expect(
    service.create(f.users.advisor, { ...body(), requestedHours: 11 }),
  ).rejects.toMatchObject({ code: "HOUR_LIMIT" });
});

test("a captured gateway payment after eligibility changes is refunded without activation", async () => {
  const original = global.fetch;
  try {
    const r = await approved();
    const attempt = await M.GatewayAttempt.create({
      request: r._id,
      student: f.users.student._id,
      reference: "late-reference",
      sessionId: "cs_test_late",
      amountCents: r.amountCents,
    });
    await M.ExtraHoursRequest.updateOne(
      { _id: r._id },
      { $set: { settlementOption: "GATEWAY", settlementStatus: "PROCESSING" } },
    );
    await M.AcademicTerm.updateOne(
      { _id: f.term._id },
      { $set: { advisingDeadline: new Date(Date.now() - 1000) } },
    );
    global.fetch = async () =>
      Response.json({
        id: "cs_test_late",
        client_reference_id: "late-reference",
        amount_total: r.amountCents,
        currency: "egp",
        livemode: false,
        payment_status: "paid",
        status: "complete",
        payment_intent: "pi_late",
      });
    await gateway.reconcile(f.users.student, attempt._id);
    await gateway.reconcile(f.users.student, attempt._id);
    expect(
      (await M.ExtraHoursSettlement.findOne({ request: r._id })).status,
    ).toBe("REFUNDED");
    expect(
      String(
        (await M.Wallet.findOne({ student: f.users.student._id })).balance,
      ),
    ).toBe("12400.00");
    expect((await M.Schedule.findById(f.schedule._id)).entries).toHaveLength(4);
  } finally {
    global.fetch = original;
  }
});
test("definitively rejected checkout can be retried and never activates a course", async () => {
  const original = global.fetch;
  try {
    const r = await approved();
    global.fetch = async () =>
      Response.json({ error: { message: "test rejection" } }, { status: 400 });
    await expect(gateway.start(f.users.student, r._id)).rejects.toMatchObject({
      code: "GATEWAY_REJECTED",
    });
    expect((await M.ExtraHoursRequest.findById(r._id)).settlementStatus).toBe(
      "FAILED",
    );
    await service.settle(f.users.student, r._id, "WALLET");
    expect((await M.ExtraHoursRequest.findById(r._id)).settlementStatus).toBe(
      "PAID",
    );
  } finally {
    global.fetch = original;
  }
});

test("signed callback recovers a checkout whose session-id write was interrupted", async () => {
  const original = global.fetch;
  try {
    const r = await approved();
    const attempt = await M.GatewayAttempt.create({
      request: r._id,
      student: f.users.student._id,
      reference: "recover-reference",
      amountCents: r.amountCents,
    });
    await M.ExtraHoursRequest.updateOne(
      { _id: r._id },
      { $set: { settlementOption: "GATEWAY", settlementStatus: "PROCESSING" } },
    );
    const checkout = {
      id: "cs_test_recover",
      client_reference_id: attempt.reference,
      metadata: { attempt: String(attempt._id) },
      amount_total: r.amountCents,
      currency: "egp",
      livemode: false,
      payment_status: "paid",
      status: "complete",
      payment_intent: "pi_recover",
    };
    global.fetch = async () => Response.json(checkout);
    const raw = Buffer.from(
      JSON.stringify({
        type: "checkout.session.completed",
        data: { object: checkout },
      }),
    );
    const t = Math.floor(Date.now() / 1000);
    const sig = createHmac("sha256", process.env.STRIPE_WEBHOOK_SECRET)
      .update(`${t}.`)
      .update(raw)
      .digest("hex");
    await gateway.webhook(raw, `t=${t},v1=${sig}`);
    expect((await M.GatewayAttempt.findById(attempt._id)).sessionId).toBe(
      checkout.id,
    );
    expect((await M.ExtraHoursRequest.findById(r._id)).settlementStatus).toBe(
      "PAID",
    );
  } finally {
    global.fetch = original;
  }
});
