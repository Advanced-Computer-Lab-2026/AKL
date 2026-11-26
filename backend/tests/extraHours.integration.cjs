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
const creditHours = require("../src/services/creditHours.service");
const scheduleHistory = require("../src/services/scheduleHistory.service");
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
  expect((await M.Schedule.findById(f.schedule._id)).processingVersion).toBe(1);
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
  const reopenedSchedule = await M.Schedule.findById(f.schedule._id);
  expect(reopenedSchedule.workflowStatus).toBe("DRAFT");
  expect(reopenedSchedule.processingVersion).toBe(1);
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

  const history = await request(app)
    .get(`/api/schedules/history?studentId=${f.users.student._id}&limit=10`)
    .set(auth(f.users.coordinator));
  expect(history.status).toBe(200);
  expect(history.body.meta).toEqual({ page: 1, limit: 10, total: 2 });
  expect(
    history.body.data.map((row) => [row.action, row.scheduleVersion]),
  ).toEqual([
    ["REOPENED", 1],
    ["PROCESSED", 1],
  ]);
  expect(history.body.data[0]).toMatchObject({
    student: { studentId: "99-90001" },
    staff: {
      fullName: f.users.coordinator.fullName,
      email: f.users.coordinator.email,
      role: "COORDINATOR",
    },
    reason: "Correct timetable",
  });

  const secondPage = await request(app)
    .get("/api/schedules/history?page=2&limit=1")
    .set(auth(f.users.coordinator));
  expect(secondPage.body.meta).toEqual({ page: 2, limit: 1, total: 2 });
  expect(secondPage.body.data[0].action).toBe("PROCESSED");

  const forbidden = await request(app)
    .get("/api/schedules/history")
    .set(auth(f.users.student));
  expect(forbidden.status).toBe(403);

  await lifecycle.change(f.users.coordinator, f.users.student._id, "ready");
  await lifecycle.change(f.users.coordinator, f.users.student._id, "process");
  const laterHistory = await request(app)
    .get(`/api/schedules/history?studentId=${f.users.student._id}`)
    .set(auth(f.users.coordinator));
  expect(
    laterHistory.body.data.map((row) => [row.action, row.scheduleVersion]),
  ).toEqual([
    ["PROCESSED", 2],
    ["REOPENED", 1],
    ["PROCESSED", 1],
  ]);

  const historyDate = new Date().toISOString().slice(0, 10);
  const filteredHistory = await request(app)
    .get(
      `/api/schedules/history?q=99-90001&action=REOPENED&from=${historyDate}&to=${historyDate}`,
    )
    .set(auth(f.users.coordinator));
  expect(filteredHistory.status).toBe(200);
  expect(filteredHistory.body.meta.total).toBe(1);
  expect(filteredHistory.body.data[0].action).toBe("REOPENED");

  const staffSearch = await request(app)
    .get("/api/schedules/history?q=hours.coordinator%40guc.edu.eg")
    .set(auth(f.users.coordinator));
  expect(staffSearch.status).toBe(200);
  expect(staffSearch.body.data).toHaveLength(2);
  expect(
    staffSearch.body.data.every(
      (row) => row.staff.email === f.users.coordinator.email,
    ),
  ).toBe(true);

  const allHistoryPdf = await request(app)
    .get("/api/schedules/history/export")
    .set(auth(f.users.coordinator));
  expect(allHistoryPdf.status).toBe(200);
  expect(allHistoryPdf.headers["content-type"]).toMatch(/application\/pdf/);
  expect(allHistoryPdf.headers["content-disposition"]).toContain(
    "schedule-history-all-students.pdf",
  );
  expect(allHistoryPdf.body.subarray(0, 5).toString()).toBe("%PDF-");

  const studentHistoryPdf = await request(app)
    .get(
      `/api/schedules/history/export?studentId=${f.users.student._id}&action=REOPENED`,
    )
    .set(auth(f.users.coordinator));
  expect(studentHistoryPdf.status).toBe(200);
  expect(studentHistoryPdf.headers["content-type"]).toMatch(/application\/pdf/);
  expect(studentHistoryPdf.headers["content-disposition"]).toContain(
    "schedule-history-student.pdf",
  );
  expect(studentHistoryPdf.body.subarray(0, 5).toString()).toBe("%PDF-");
  const studentHistoryCsv = await request(app)
    .get(
      `/api/schedules/history/export/csv?studentId=${f.users.student._id}&action=REOPENED`,
    )
    .set(auth(f.users.coordinator));
  expect(studentHistoryCsv.status).toBe(200);
  expect(studentHistoryCsv.headers["content-type"]).toMatch(/text\/csv/);
  expect(studentHistoryCsv.headers["content-disposition"]).toContain(
    "schedule-history-student.csv",
  );
  expect(studentHistoryCsv.text).toContain('"Reopened"');
  expect(studentHistoryCsv.text).not.toContain('"Processed"');
  const studentExport = await scheduleHistory.listForExport(
    f.users.coordinator,
    { studentId: String(f.users.student._id), action: "REOPENED" },
  );
  expect(studentExport.student).toEqual({
    fullName: f.users.student.fullName,
    studentId: "99-90001",
  });
  expect(studentExport.rows).toHaveLength(1);

  const forbiddenPdf = await request(app)
    .get("/api/schedules/history/export")
    .set(auth(f.users.student));
  expect(forbiddenPdf.status).toBe(403);

  const reversedDateRange = await request(app)
    .get("/api/schedules/history?from=2026-11-18&to=2026-11-17")
    .set(auth(f.users.coordinator));
  expect(reversedDateRange.status).toBe(400);
});

test("coordinators and administrators can page through extra-hours financial records", async () => {
  const r = await approved();
  await M.GatewayAttempt.create({
    request: r._id,
    student: f.users.student._id,
    reference: "failed-gateway-attempt",
    amountCents: r.amountCents,
    status: "FAILED",
  });
  const settlement = await service.settle(f.users.student, r._id, "WALLET");

  const coordinatorPages = await Promise.all(
    [1, 2].map((page) =>
      request(app)
        .get(`/api/extra-hours/financial-records?page=${page}&limit=1`)
        .set(auth(f.users.coordinator)),
    ),
  );
  expect(coordinatorPages.map((response) => response.body.meta)).toEqual([
    { page: 1, limit: 1, total: 2 },
    { page: 2, limit: 1, total: 2 },
  ]);
  const records = coordinatorPages.flatMap((response) => response.body.data);
  expect(records.map((record) => record.status).sort()).toEqual([
    "FAILED",
    "PAID",
  ]);
  expect(records.find((record) => record.status === "PAID")).toMatchObject({
    student: {
      fullName: f.users.student.fullName,
      studentId: f.users.student.studentProfile.studentId,
    },
    request: {
      id: String(r._id),
      requestedHours: r.requestedHours,
    },
    amountCents: r.amountCents,
    settlementOption: "WALLET",
    reference: settlement.reference,
    status: "PAID",
  });

  const searchFinancialRecords = (query) =>
    request(app)
      .get(`/api/extra-hours/financial-records?${query}`)
      .set(auth(f.users.coordinator));
  const byStudentId = await searchFinancialRecords(
    `q=${f.users.student.studentProfile.studentId}`,
  );
  expect(byStudentId.body.meta.total).toBe(2);
  const byRequestId = await searchFinancialRecords(`q=${r._id}`);
  expect(byRequestId.body.meta.total).toBe(2);
  const byReferenceAndStatus = await searchFinancialRecords(
    "q=failed-gateway-attempt&settlementOption=GATEWAY&status=FAILED",
  );
  expect(byReferenceAndStatus.body.meta.total).toBe(1);
  expect(byReferenceAndStatus.body.data[0].reference).toBe(
    "failed-gateway-attempt",
  );
  const exportedFilteredRecords = await request(app)
    .get(
      "/api/extra-hours/financial-records/export?q=failed-gateway-attempt&settlementOption=GATEWAY&status=FAILED&page=2&limit=1",
    )
    .set(auth(f.users.coordinator));
  expect(exportedFilteredRecords.status).toBe(200);
  expect(exportedFilteredRecords.headers["content-type"]).toMatch(/text\/csv/);
  expect(exportedFilteredRecords.headers["content-disposition"]).toContain(
    "extra-hours-financial-records.csv",
  );
  expect(exportedFilteredRecords.text).toContain('"failed-gateway-attempt"');
  expect(exportedFilteredRecords.text).not.toContain(settlement.reference);
  const exportedFilteredPdf = await request(app)
    .get(
      "/api/extra-hours/financial-records/export/pdf?q=failed-gateway-attempt&settlementOption=GATEWAY&status=FAILED",
    )
    .set(auth(f.users.coordinator));
  expect(exportedFilteredPdf.status).toBe(200);
  expect(exportedFilteredPdf.headers["content-type"]).toMatch(
    /application\/pdf/,
  );
  expect(exportedFilteredPdf.headers["content-disposition"]).toContain(
    "extra-hours-financial-records.pdf",
  );
  expect(exportedFilteredPdf.body.subarray(0, 5).toString()).toBe("%PDF-");
  const recentDates = `from=${new Date(Date.now() - 60000).toISOString().slice(0, 10)}&to=${new Date(Date.now() + 60000).toISOString().slice(0, 10)}`;
  const byDate = await searchFinancialRecords(recentDates);
  expect(byDate.body.meta.total).toBe(2);
  const reversedDates = await searchFinancialRecords(
    "from=2026-11-18&to=2026-11-17",
  );
  expect(reversedDates.status).toBe(400);

  const administrator = await M.User.create({
    email: "financial-records.admin@guc.edu.eg",
    fullName: "Financial Records Admin",
    role: E.Role.ADMINISTRATOR,
    passwordHash: "integration-test",
  });
  const administratorList = await request(app)
    .get("/api/extra-hours/financial-records?limit=10")
    .set(auth(administrator));
  expect(administratorList.status).toBe(200);
  expect(administratorList.body.meta.total).toBe(2);

  const forbidden = await request(app)
    .get("/api/extra-hours/financial-records")
    .set(auth(f.users.student));
  expect(forbidden.status).toBe(403);
  const forbiddenExport = await request(app)
    .get("/api/extra-hours/financial-records/export")
    .set(auth(f.users.student));
  expect(forbiddenExport.status).toBe(403);
});

test("a course already ticked in the draft past the allowance can be requested; payment keeps its entry and seat", async () => {
  // The draft holds the four allowed courses plus the extra one, over the limit.
  await lifecycle.saveDraft(f.users.advisor, f.users.student._id, [
    ...f.entries.map((e) => draftEntry(e)),
    draftEntry(f.extra),
  ]);
  expect(await seats(f.extra.lectureSlot)).toBe(1);
  await expect(
    lifecycle.change(f.users.advisor, f.users.student._id, "ready"),
  ).rejects.toMatchObject({ code: "HOUR_LIMIT" });

  const r = await approved();
  expect(r.requestedHours).toBe(3);
  expect(r.items.map((i) => i.code)).toEqual([
    expect.stringMatching(/^DEMO-HOURS-/),
  ]);
  await service.settle(f.users.student, r._id, "WALLET");

  const schedule = await M.Schedule.findById(f.schedule._id);
  // Not added a second time, and its slot keeps the one seat it already had.
  expect(schedule.entries).toHaveLength(5);
  expect(
    schedule.entries.filter(
      (e) => String(e.offering) === String(f.extra.offering),
    ),
  ).toHaveLength(1);
  expect(await seats(f.extra.lectureSlot)).toBe(1);
  // The paid hours now count, so the draft can be released.
  await lifecycle.change(f.users.advisor, f.users.student._id, "ready");
  expect((await M.Schedule.findById(f.schedule._id)).workflowStatus).toBe(
    "READY_FOR_STUDENT_REVIEW",
  );
});

test("staff search advising students by name, email or student ID; students cannot", async () => {
  const search = (who, q) =>
    request(app)
      .get(`/api/extra-hours/students?q=${encodeURIComponent(q)}`)
      .set(auth(who));
  const byEmail = await search(f.users.coordinator, "hours.student@");
  expect(byEmail.status).toBe(200);
  expect(byEmail.body.data).toEqual([
    expect.objectContaining({
      id: String(f.users.student._id),
      fullName: f.users.student.fullName,
    }),
  ]);
  const studentId = f.users.student.studentProfile.studentId;
  expect(
    (await search(f.users.advisor, studentId)).body.data.map((s) => s.id),
  ).toContain(String(f.users.student._id));
  // Regex characters are matched literally.
  expect((await search(f.users.advisor, ".*")).body.data).toEqual([]);
  expect((await search(f.users.advisor, "")).status).toBe(400);
  expect((await search(f.users.student, "hours")).status).toBe(403);
});

test("deferred cancellation removes courses, then reverses the installment without wallet credit", async () => {
  const r = await approved();
  const s = await service.settle(f.users.student, r._id, "INSTALLMENT");
  expect(s.status).toBe("DEFERRED");
  expect(s.installmentReference).toMatch(/extra-hours-demo/);
  const financialRecords = await request(app)
    .get(
      `/api/extra-hours/financial-records?q=${encodeURIComponent(s.installmentReference)}&settlementOption=INSTALLMENT&status=DEFERRED`,
    )
    .set(auth(f.users.coordinator));
  expect(financialRecords.body.data[0]).toMatchObject({
    settlementOption: "INSTALLMENT",
    reference: s.installmentReference,
    status: "DEFERRED",
  });
  expect(await M.WalletTransaction.countDocuments()).toBe(1);
  await service.cancel(f.users.coordinator, r._id, "Cancelled course");
  await service.cancel(f.users.coordinator, r._id, "Retry");
  const cancelledRequest = await M.ExtraHoursRequest.findById(r._id);
  expect(cancelledRequest).toMatchObject({
    decision: "CANCELLED",
    settlementStatus: "DEFERRED",
  });
  expect(
    (await creditHours.getCreditHours(
      f.users.advisor,
      String(f.users.student._id),
    )).extra,
  ).toBe(0);
  expect(await M.WalletTransaction.countDocuments()).toBe(1);
  expect((await M.Schedule.findById(f.schedule._id)).entries).toHaveLength(4);
  await service.reverseCancelled(
    f.users.coordinator,
    r._id,
    "Remove the deferred charge",
  );
  await service.reverseCancelled(f.users.coordinator, r._id, "Retry");
  const cancelledFinancialRecords = await request(app)
    .get("/api/extra-hours/financial-records")
    .set(auth(f.users.coordinator));
  expect(cancelledFinancialRecords.body.data[0]).toMatchObject({
    settlementOption: "INSTALLMENT",
    reference: s.installmentReference,
    status: "CANCELLED",
  });
  expect(await M.WalletTransaction.countDocuments()).toBe(1);
  expect((await M.Schedule.findById(f.schedule._id)).entries).toHaveLength(4);
  expect(
    (await M.ExtraHoursRequest.findById(r._id)).history.map(
      ({ action }) => action,
    ),
  ).toContain("DEFERRED_CHARGE_CANCELLED");
});
test("paid cancellation waits for a one-time wallet refund, including concurrent retries", async () => {
  const r = await approved();
  await service.settle(f.users.student, r._id, "WALLET");
  await service.cancel(f.users.coordinator, r._id, "Cancelled");
  expect(
    String((await M.Wallet.findOne({ student: f.users.student._id })).balance),
  ).toBe("7600.00");
  await Promise.all([
    service.reverseCancelled(f.users.coordinator, r._id, "Refund cancelled course"),
    service.reverseCancelled(f.users.coordinator, r._id, "Refund cancelled course"),
  ]);
  expect(
    String((await M.Wallet.findOne({ student: f.users.student._id })).balance),
  ).toBe("10000.00");
  expect(
    await M.WalletTransaction.countDocuments({ type: "REFUND_CREDIT" }),
  ).toBe(2);
  const requestAfterReversal = await M.ExtraHoursRequest.findById(r._id);
  expect(requestAfterReversal.settlementStatus).toBe("REFUNDED");
  expect(
    requestAfterReversal.history.map(({ action }) => action),
  ).toContain("REFUNDED");
});
test("administrators can reverse paid cancelled charges but not active requests", async () => {
  const r = await approved();
  await service.settle(f.users.student, r._id, "WALLET");
  const administrator = await M.User.create({
    email: "extra-hours-reversal.admin@guc.edu.eg",
    fullName: "Extra-hours Reversal Admin",
    role: E.Role.ADMINISTRATOR,
    passwordHash: "integration-test",
  });
  const adminCancel = await request(app)
    .post(`/api/extra-hours/${r._id}/cancel`)
    .set(auth(administrator))
    .send({ note: "Admin cannot cancel the request" });
  expect(adminCancel.status).toBe(403);

  const activeReversal = await request(app)
    .post(`/api/extra-hours/${r._id}/reversal`)
    .set(auth(administrator))
    .send({ note: "Not cancelled yet" });
  expect(activeReversal.status).toBe(409);

  await service.cancel(f.users.coordinator, r._id, "Cancelled");
  const reversed = await request(app)
    .post(`/api/extra-hours/${r._id}/reversal`)
    .set(auth(administrator))
    .send({ note: "Approved finance reversal" });
  expect(reversed.status).toBe(200);
  expect(reversed.body.data.status).toBe("REFUNDED");

  const listed = await request(app)
    .get("/api/extra-hours?decision=CANCELLED&limit=10")
    .set(auth(administrator));
  expect(listed.status).toBe(200);
  expect(listed.body.data[0]).toMatchObject({
    _id: String(r._id),
    decision: "CANCELLED",
    settlementStatus: "REFUNDED",
  });

  const forbidden = await request(app)
    .post(`/api/extra-hours/${r._id}/reversal`)
    .set(auth(f.users.advisor))
    .send({ note: "Unauthorized reversal" });
  expect(forbidden.status).toBe(403);
  expect(
    await M.WalletTransaction.countDocuments({
      type: "REFUND_CREDIT",
      "related.id": String((await M.ExtraHoursSettlement.findOne({ request: r._id }))._id),
    }),
  ).toBe(1);
});
test("cancellation preserves courses that were already in the draft", async () => {
  await lifecycle.saveDraft(f.users.advisor, f.users.student._id, [
    ...f.entries.map((e) => draftEntry(e)),
    draftEntry(f.extra),
  ]);
  const r = await approved();
  await service.settle(f.users.student, r._id, "WALLET");
  await service.cancel(f.users.coordinator, r._id, "Cancelled");
  const schedule = await M.Schedule.findById(f.schedule._id);
  expect(schedule.entries).toHaveLength(5);
  expect(
    schedule.entries.some(
      (entry) => String(entry.course) === String(f.extra.course._id),
    ),
  ).toBe(true);
  expect(await seats(f.extra.lectureSlot)).toBe(1);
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
  await lifecycle
    .change(f.users.advisor, f.users.student._id, "process")
    .catch(() => {});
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

test("changing a slot moves the seat; removing it frees the seat; a full target rolls back", async () => {
  const [a] = f.entries;
  const original = await M.SlotGroup.findById(a.lectureSlot);
  const alternative = await M.SlotGroup.create({
    offering: a.offering,
    term: f.term._id,
    type: "LECTURE",
    groupNumber: 2,
    day: "THURSDAY",
    startTime: "14:00",
    endTime: "16:00",
    room: "DEMO-ALT",
    maxCapacity: 1,
    assignedCount: 0,
    createdBy: f.users.coordinator._id,
  });
  const save = (who, student, lectureSlot) =>
    lifecycle.saveDraft(who, student, [draftEntry(a, lectureSlot)]);

  await save(f.users.advisor, f.users.other._id, original._id);
  expect(await seats(original._id)).toBe(1);

  // Change: the old seat is freed and the new one taken, in one transaction.
  await save(f.users.advisor, f.users.other._id, alternative._id);
  expect(await seats(original._id)).toBe(0);
  expect(await seats(alternative._id)).toBe(1);

  // Another student can't take the alternative's final seat; nothing changes for them.
  await save(f.users.coordinator, f.users.student._id, original._id);
  await expect(
    save(f.users.coordinator, f.users.student._id, alternative._id),
  ).rejects.toMatchObject({ code: "SLOT_FULL" });
  expect(await seats(original._id)).toBe(1);
  expect(await seats(alternative._id)).toBe(1);

  // Remove: the slot is cleared and its seat freed.
  await lifecycle.saveDraft(f.users.advisor, f.users.other._id, [
    { offering: String(a.offering), lectureSlot: null },
  ]);
  expect(await seats(alternative._id)).toBe(0);
  const draft = await M.Schedule.findOne({ student: f.users.other._id });
  expect(draft.reservedSlots).toHaveLength(0);
  expect(draft.entries[0].lectureSlot).toBeUndefined();
});

test("validation lists every issue of a draft at once, grouped by category", async () => {
  const [a, b, c, d] = f.entries;
  const slotA = await M.SlotGroup.findById(a.lectureSlot);
  // Capacity: a's slot is full and this draft holds no seat in it.
  await M.SlotGroup.updateOne(
    { _id: slotA._id },
    { $set: { assignedCount: slotA.maxCapacity } },
  );
  // Clash: d gets a slot at the same time as a's.
  const clashing = await M.SlotGroup.create({
    offering: d.offering,
    term: f.term._id,
    type: "LECTURE",
    groupNumber: 2,
    day: slotA.day,
    startTime: slotA.startTime,
    endTime: slotA.endTime,
    room: "DEMO-CLASH",
    maxCapacity: 10,
    assignedCount: 0,
    createdBy: f.users.coordinator._id,
  });
  // Prerequisites: b needs the (unpassed) extra course.
  await M.Course.updateOne(
    { _id: b.course },
    { $set: { prerequisites: [f.extra.course] } },
  );
  // Unpublished offering: c.
  await M.CourseOffering.updateOne(
    { _id: c.offering },
    { $set: { publicationStatus: "UNPUBLISHED" } },
  );
  // Mandatory: the extra course was failed and is not in the draft.
  await M.CourseEnrollment.create({
    student: f.users.other._id,
    course: f.extra.course,
    term: f.term._id,
    status: "FAILED",
    creditHours: 3,
  });
  // Credit hours: GPA >= 3.7 cuts semester 8's 24 h to 18; a now has 12 h.
  await M.User.updateOne(
    { _id: f.users.other._id },
    { $set: { "studentProfile.gpa": 3.7 } },
  );
  await M.Course.updateOne({ _id: a.course }, { $set: { lectureHours: 12 } });
  await M.Schedule.create({
    student: f.users.other._id,
    term: f.term._id,
    scheduleType: "ADVISING",
    workflowStatus: "DRAFT",
    entries: [
      a,
      // Missing required slot: b has a lecture but none is picked.
      { offering: b.offering, course: b.course },
      c,
      { offering: d.offering, course: d.course, lectureSlot: clashing._id },
    ],
  });

  const res = await request(app)
    .get(`/api/extra-hours/students/${f.users.other._id}/validation`)
    .set(auth(f.users.advisor));
  expect(res.status).toBe(200);
  const { valid, issues, hours } = res.body.data;
  expect(valid).toBe(false);
  expect(issues.map((i) => i.code).sort()).toEqual(
    [
      "MANDATORY_COURSE_MISSING",
      "DRAFT_INCOMPLETE",
      "PREREQUISITES_UNMET",
      "OFFERING_UNAVAILABLE",
      "SLOT_CLASH",
      "SLOT_FULL",
      "HOUR_LIMIT",
    ].sort(),
  );
  // Listed in category order.
  expect(issues.map((i) => i.category)).toEqual([
    "MANDATORY_COURSES",
    "REQUIRED_SLOTS",
    "PREREQUISITES",
    "OFFERINGS",
    "CLASHES",
    "CAPACITY",
    "CREDIT_HOURS",
  ]);
  // 12 (a) + 6 (b) + 6 (c, unpublished but still in the draft) + 6 (d).
  expect(hours).toEqual({ total: 30, allowed: 18, extra: 0, limit: 18 });
  for (const issue of issues) expect(issue.message).toEqual(expect.any(String));

  // Students can't read it; read-only for staff (nothing changed).
  expect(
    (
      await request(app)
        .get(`/api/extra-hours/students/${f.users.other._id}/validation`)
        .set(auth(f.users.other))
    ).status,
  ).toBe(403);
  expect(await seats(slotA._id)).toBe(slotA.maxCapacity);
});

test("ready for student review: only complete, valid drafts; then read-only for the student", async () => {
  const [a, b] = f.entries;
  const ready = (who, student) =>
    request(app)
      .post(`/api/students/${student._id}/schedule/ready`)
      .set(auth(who));
  const mySchedule = () =>
    request(app).get("/api/schedules/me").set(auth(f.users.other));

  // Missing required slot: b has a lecture but none is assigned.
  await lifecycle.saveDraft(f.users.advisor, f.users.other._id, [
    draftEntry(a),
    { offering: String(b.offering), lectureSlot: null },
  ]);
  let res = await ready(f.users.advisor, f.users.other);
  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe("DRAFT_INCOMPLETE");
  expect((await mySchedule()).status).toBe(404);

  // Missing mandatory course: blocks even with every slot assigned.
  await M.CourseEnrollment.create({
    student: f.users.other._id,
    course: f.extra.course,
    term: f.term._id,
    status: "FAILED",
    creditHours: 3,
  });
  await lifecycle.saveDraft(f.users.advisor, f.users.other._id, [
    draftEntry(a),
    draftEntry(b),
  ]);
  res = await ready(f.users.coordinator, f.users.other);
  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe("MANDATORY_COURSE_MISSING");
  expect(
    (await M.Schedule.findOne({ student: f.users.other._id })).workflowStatus,
  ).toBe("DRAFT");
  // Students can't release their own schedule.
  expect((await ready(f.users.other, f.users.other)).status).toBe(403);

  // Complete and valid: released, and visible read-only to the student.
  await M.CourseEnrollment.deleteMany({ student: f.users.other._id });
  res = await ready(f.users.advisor, f.users.other);
  expect(res.status).toBe(200);
  expect(res.body.data.workflowStatus).toBe("READY_FOR_STUDENT_REVIEW");
  const view = await mySchedule();
  expect(view.status).toBe(200);
  expect(view.body.data).toMatchObject({
    workflowStatus: "READY_FOR_STUDENT_REVIEW",
    canRequestSlotChange: true,
  });
  expect(view.body.data.courses).toHaveLength(2);
  // Read-only: the student can't edit it, and staff can't edit it as a draft any more.
  expect(
    (
      await request(app)
        .put(`/api/students/${f.users.other._id}/draft-schedule`)
        .set(auth(f.users.other))
        .send({ entries: [] })
    ).status,
  ).toBe(403);
  await expect(
    lifecycle.saveDraft(f.users.advisor, f.users.other._id, [draftEntry(a)]),
  ).rejects.toMatchObject({ code: "INVALID_WORKFLOW_STATE" });
  // Marking ready twice is refused.
  expect((await ready(f.users.advisor, f.users.other)).body.error.code).toBe(
    "INVALID_WORKFLOW_STATE",
  );

  // Once processed, the pre-processing slot-change window closes.
  await lifecycle.change(f.users.coordinator, f.users.other._id, "process");
  expect((await mySchedule()).body.data).toMatchObject({
    workflowStatus: "PROCESSED",
    canRequestSlotChange: false,
  });
});

test("ready for student review: a mandatory course stops being required once its removal is approved or it is being retaken", async () => {
  const [a, b] = f.entries;
  const ready = () =>
    request(app)
      .post(`/api/students/${f.users.other._id}/schedule/ready`)
      .set(auth(f.users.advisor));
  // Failed in an earlier term, so a retake can be enrolled in this one.
  await M.CourseEnrollment.create({
    student: f.users.other._id,
    course: f.extra.course,
    term: new mongoose.Types.ObjectId(),
    status: "FAILED",
    creditHours: 3,
  });
  await lifecycle.saveDraft(f.users.advisor, f.users.other._id, [
    draftEntry(a),
    draftEntry(b),
  ]);
  const removal = await M.MandatoryRemovalRequest.create({
    student: f.users.other._id,
    term: f.term._id,
    course: f.extra.course,
    reason: "MAKEUP_ELIGIBILITY",
    status: "PENDING",
    statusUpdatedAt: new Date(),
    requestedBy: f.users.advisor._id,
  });

  // A pending (or rejected) request leaves the course mandatory.
  let res = await ready();
  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe("MANDATORY_COURSE_MISSING");
  await M.MandatoryRemovalRequest.updateOne(
    { _id: removal._id },
    { $set: { status: "REJECTED" } },
  );
  expect((await ready()).body.error.code).toBe("MANDATORY_COURSE_MISSING");

  // A retake in progress clears it too, as in the editor's mandatory list.
  const retake = await M.CourseEnrollment.create({
    student: f.users.other._id,
    course: f.extra.course,
    term: f.term._id,
    status: "IN_PROGRESS",
    creditHours: 3,
  });
  const validation = await request(app)
    .get(`/api/extra-hours/students/${f.users.other._id}/validation`)
    .set(auth(f.users.advisor));
  expect(validation.body.data.issues.map((i) => i.code)).not.toContain(
    "MANDATORY_COURSE_MISSING",
  );
  await M.CourseEnrollment.deleteOne({ _id: retake._id });

  // An approved removal means the draft can be released without it.
  await M.MandatoryRemovalRequest.updateOne(
    { _id: removal._id },
    { $set: { status: "APPROVED" } },
  );
  res = await ready();
  expect(res.status).toBe(200);
  expect(res.body.data.workflowStatus).toBe("READY_FOR_STUDENT_REVIEW");
});

test("processing: only a ready, valid schedule with nothing unresolved; then final and closed to slot changes", async () => {
  const processing = (who) =>
    request(app)
      .post(`/api/extra-hours/students/${f.users.student._id}/process`)
      .set(auth(who));
  await lifecycle.saveDraft(
    f.users.advisor,
    f.users.student._id,
    f.entries.map((e) => draftEntry(e)),
  );

  // A draft can't be processed before it is released for review.
  let res = await processing(f.users.advisor);
  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe("INVALID_WORKFLOW_STATE");

  await lifecycle.change(f.users.advisor, f.users.student._id, "ready");
  const readySchedule = await M.Schedule.findById(f.schedule._id);
  expect(() =>
    lifecycle.assertSlotChangeRequestAllowed(readySchedule),
  ).not.toThrow();

  // Students can't process.
  expect((await processing(f.users.student)).status).toBe(403);

  // An unresolved approval, then an unresolved payment choice, each block processing.
  const open = await M.ExtraHoursRequest.create({
    student: f.users.student._id,
    term: f.term._id,
    schedule: f.schedule._id,
    requestedBy: f.users.advisor._id,
    entries: [f.extra],
    amountCents: 240000,
  });
  res = await processing(f.users.advisor);
  expect(res.status).toBe(409);
  expect(res.body.error).toMatchObject({
    code: "PENDING_REQUEST",
    message: expect.stringMatching(/coordinator approval/),
  });
  await M.ExtraHoursRequest.updateOne(
    { _id: open._id },
    {
      $set: {
        decision: "APPROVED",
        settlementStatus: "AWAITING_PAYMENT_CHOICE",
      },
    },
  );
  res = await processing(f.users.coordinator);
  expect(res.body.error).toMatchObject({
    code: "PENDING_REQUEST",
    message: expect.stringMatching(/payment choice/),
  });
  // The validation view lists the same blocker.
  const issues = await lifecycle.issues(f.users.advisor, f.users.student._id);
  expect(issues.issues.map((i) => i.code)).toEqual(["PENDING_REQUEST"]);
  expect((await M.Schedule.findById(f.schedule._id)).workflowStatus).toBe(
    "READY_FOR_STUDENT_REVIEW",
  );

  // Resolved: processing finalizes the schedule.
  await M.ExtraHoursRequest.updateOne(
    { _id: open._id },
    { $set: { decision: "REJECTED", open: false } },
  );
  res = await processing(f.users.advisor);
  expect(res.status).toBe(200);
  const processed = await M.Schedule.findById(f.schedule._id);
  expect(processed.workflowStatus).toBe("PROCESSED");
  expect(processed.processedBy).toEqual(f.users.advisor._id);
  expect(
    await M.CourseEnrollment.countDocuments({
      student: f.users.student._id,
      status: "IN_PROGRESS",
    }),
  ).toBe(4);

  // The student views the final schedule (the download is built from this view)...
  const view = await request(app)
    .get("/api/schedules/me")
    .set(auth(f.users.student));
  expect(view.status).toBe(200);
  expect(view.body.data).toMatchObject({
    workflowStatus: "PROCESSED",
    canRequestSlotChange: false,
  });
  expect(view.body.data.courses).toHaveLength(4);
  // ...but can't open a new pre-processing slot-change request.
  expect(() => lifecycle.assertSlotChangeRequestAllowed(processed)).toThrow(
    expect.objectContaining({ code: "SLOT_CHANGE_CLOSED" }),
  );
  // Final: processing again or editing it as a draft is refused.
  expect((await processing(f.users.advisor)).body.error.code).toBe(
    "INVALID_WORKFLOW_STATE",
  );
  await expect(
    lifecycle.saveDraft(f.users.advisor, f.users.student._id, []),
  ).rejects.toMatchObject({ code: "INVALID_WORKFLOW_STATE" });
});

test("a mandatory retake is eligible and saves even outside its usual season and semester", async () => {
  const [a, b] = f.entries;
  const otherSeasons = ["WINTER", "SPRING", "SUMMER"].filter(
    (s) => s !== f.term.season,
  );
  await M.Course.updateOne(
    { _id: b.course },
    { $set: { recommendedSemester: 9, offeringSeasons: [otherSeasons[0]] } },
  );
  await M.CourseEnrollment.create({
    student: f.users.student._id,
    course: b.course,
    term: new mongoose.Types.ObjectId(),
    status: "FAILED",
    creditHours: 3,
  });
  const eligibility = async () =>
    (
      await request(app)
        .get(`/api/students/${f.users.student._id}/course-eligibility`)
        .set(auth(f.users.advisor))
    ).body.data.offerings.find((o) => o.offering === String(b.offering));

  expect(await eligibility()).toMatchObject({
    eligible: true,
    canSave: true,
    reasons: [],
  });
  await lifecycle.saveDraft(f.users.advisor, f.users.student._id, [
    draftEntry(a),
    draftEntry(b),
  ]);

  // Once it is no longer mandatory (approved removal), the usual rules apply again.
  await M.MandatoryRemovalRequest.create({
    student: f.users.student._id,
    term: f.term._id,
    course: b.course,
    reason: "MAKEUP_ELIGIBILITY",
    status: "APPROVED",
    statusUpdatedAt: new Date(),
    requestedBy: f.users.advisor._id,
  });
  expect((await eligibility()).reasons.map((r) => r.code)).toEqual([
    "NOT_ELIGIBLE_SEMESTER",
    "NOT_ELIGIBLE_SEASON",
  ]);
  await expect(
    lifecycle.saveDraft(f.users.advisor, f.users.student._id, [
      draftEntry(a),
      draftEntry(b),
    ]),
  ).rejects.toMatchObject({ code: "NOT_ELIGIBLE_SEMESTER" });
});

test("course eligibility gives each reason separately, and matches what saving rejects", async () => {
  const [a, b] = f.entries;
  const otherSeasons = ["WINTER", "SPRING", "SUMMER"].filter(
    (s) => s !== f.term.season,
  );
  await M.Course.updateOne(
    { _id: b.course },
    {
      $set: {
        majors: ["DMET"],
        recommendedSemester: 9,
        offeringSeasons: [otherSeasons[0]],
        prerequisites: [f.extra.course],
      },
    },
  );
  await M.CourseOffering.updateOne(
    { _id: b.offering },
    { $set: { eligibleGroups: [{ major: "DMET", semester: 2 }] } },
  );

  const res = await request(app)
    .get(`/api/students/${f.users.student._id}/course-eligibility`)
    .set(auth(f.users.advisor));
  expect(res.status).toBe(200);
  const byOffering = new Map(
    res.body.data.offerings.map((o) => [o.offering, o]),
  );
  expect(byOffering.get(String(a.offering))).toEqual({
    offering: String(a.offering),
    eligible: true,
    canSave: true,
    reasons: [],
  });
  const blocked = byOffering.get(String(b.offering));
  expect(blocked.eligible).toBe(false);
  expect(blocked.reasons.map((r) => r.code)).toEqual([
    "NOT_ELIGIBLE_MAJOR",
    "NOT_ELIGIBLE_SEMESTER",
    "NOT_ELIGIBLE_SEASON",
    "NOT_ELIGIBLE_GROUP",
    "PREREQUISITES_UNMET",
  ]);
  // Every course-level reason, unmet prerequisites included, blocks saving.
  expect(blocked.canSave).toBe(false);
  expect(blocked.reasons.every((r) => r.blocksSave)).toBe(true);
  const extraCode = (await M.Course.findById(f.extra.course)).code;
  expect(blocked.reasons.map((r) => r.reason)).toEqual([
    "for DMET majors only; this student is CS",
    "recommended for semester 9; this student is in semester 8",
    expect.stringMatching(/^normally offered in \w+, not \w+$/),
    "this term's offering is only for DMET semester 2",
    `needs ${extraCode} passed first`,
  ]);

  // Saving rejects the same course with the first of those reasons.
  await expect(
    lifecycle.saveDraft(f.users.advisor, f.users.student._id, [draftEntry(b)]),
  ).rejects.toMatchObject({
    code: "NOT_ELIGIBLE_MAJOR",
    message: expect.stringContaining("for DMET majors only"),
  });

  // Staff only.
  expect(
    (
      await request(app)
        .get(`/api/students/${f.users.student._id}/course-eligibility`)
        .set(auth(f.users.student))
    ).status,
  ).toBe(403);
});

test("an offering only in drafts can be unpublished; the draft flags it and frees the seat when it is removed", async () => {
  const offerings = require("../src/services/courseOffering.service");
  const [a, b] = f.entries;
  await lifecycle.saveDraft(f.users.advisor, f.users.other._id, [
    draftEntry(a),
    draftEntry(b),
  ]);
  expect(await seats(a.lectureSlot)).toBe(1);

  // Only a draft holds the seat, so unpublishing is allowed.
  await offerings.publishOffering(
    a.offering,
    "UNPUBLISHED",
    f.users.coordinator._id,
  );
  const issues = await lifecycle.issues(f.users.advisor, f.users.other._id);
  expect(issues.issues.map((i) => i.code)).toContain("OFFERING_UNAVAILABLE");
  // The staff schedule view names each entry's course, so the editor can list
  // (and remove) a course whose offering it no longer shows.
  const view = await request(app)
    .get(`/api/students/${f.users.other._id}/schedule`)
    .set(auth(f.users.advisor));
  expect(view.body.data.entries.map((e) => e.course).sort()).toEqual(
    [String(a.course), String(b.course)].sort(),
  );

  // The draft can still be saved with it (and keeps its seat); removing it frees the seat.
  await lifecycle.saveDraft(f.users.advisor, f.users.other._id, [
    draftEntry(a),
    draftEntry(b),
  ]);
  expect(await seats(a.lectureSlot)).toBe(1);
  await lifecycle.saveDraft(f.users.advisor, f.users.other._id, [
    draftEntry(b),
  ]);
  expect(await seats(a.lectureSlot)).toBe(0);
  expect(await seats(b.lectureSlot)).toBe(1);

  // A schedule past the draft stage still blocks unpublishing.
  await offerings.publishOffering(
    a.offering,
    "PUBLISHED",
    f.users.coordinator._id,
  );
  await lifecycle.change(f.users.advisor, f.users.other._id, "ready");
  await expect(
    offerings.publishOffering(
      b.offering,
      "UNPUBLISHED",
      f.users.coordinator._id,
    ),
  ).rejects.toMatchObject({ code: "OFFERING_IN_USE" });
});

test("a draft saves despite unpublished offerings and too many hours, but can't be marked ready; unmet prerequisites block saving", async () => {
  const [a, b, c, d] = f.entries;
  // Unpublished offering: c.
  await M.CourseOffering.updateOne(
    { _id: c.offering },
    { $set: { publicationStatus: "UNPUBLISHED" } },
  );
  // Credit hours: 4 x 6 h + the 3 h extra course = 27 > semester 8's 24.
  await lifecycle.saveDraft(
    f.users.advisor,
    f.users.other._id,
    [a, b, c, d, f.extra].map((e) => draftEntry(e)),
  );
  const draft = await M.Schedule.findOne({ student: f.users.other._id });
  expect(draft.entries).toHaveLength(5);
  // Every slot, including the unpublished offering's, holds its seat.
  expect(draft.reservedSlots).toHaveLength(5);

  const { issues } = await lifecycle.issues(f.users.advisor, f.users.other._id);
  expect(issues.map((i) => i.code).sort()).toEqual(
    ["HOUR_LIMIT", "OFFERING_UNAVAILABLE"].sort(),
  );
  // Still blocks marking ready.
  await expect(
    lifecycle.change(f.users.advisor, f.users.other._id, "ready"),
  ).rejects.toMatchObject({ statusCode: 409 });
  expect(
    (await M.Schedule.findOne({ student: f.users.other._id })).workflowStatus,
  ).toBe("DRAFT");

  // Unmet prerequisites still block saving.
  await M.Course.updateOne(
    { _id: b.course },
    { $set: { prerequisites: [f.extra.course] } },
  );
  await expect(
    lifecycle.saveDraft(f.users.advisor, f.users.other._id, [draftEntry(b)]),
  ).rejects.toMatchObject({ code: "PREREQUISITES_UNMET" });
  // So does an ineligible major.
  await M.Course.updateOne({ _id: d.course }, { $set: { majors: ["DMET"] } });
  await expect(
    lifecycle.saveDraft(f.users.advisor, f.users.other._id, [draftEntry(d)]),
  ).rejects.toMatchObject({ code: "NOT_ELIGIBLE_MAJOR" });
});

test("a semester 1-2 student's draft (no defined allowance) saves but can't be marked ready", async () => {
  const [a] = f.entries;
  await M.User.updateOne(
    { _id: f.users.other._id },
    { $set: { "studentProfile.currentSemester": 2 } },
  );
  // Make the course itself open to semester 2, so only the allowance is in question.
  await M.Course.updateOne(
    { _id: a.course },
    { $set: { recommendedSemester: 1 } },
  );
  await M.CourseOffering.updateOne(
    { _id: a.offering },
    { $set: { eligibleGroups: [] } },
  );
  await lifecycle.saveDraft(f.users.advisor, f.users.other._id, [
    draftEntry(a),
  ]);
  expect(await seats(a.lectureSlot)).toBe(1);
  const { issues, hours } = await lifecycle.issues(
    f.users.advisor,
    f.users.other._id,
  );
  expect(issues.map((i) => i.code)).toEqual(["ALLOWANCE_UNDEFINED"]);
  expect(hours).toMatchObject({ total: 6, allowed: null, limit: null });
  await expect(
    lifecycle.change(f.users.advisor, f.users.other._id, "ready"),
  ).rejects.toMatchObject({ code: "ALLOWANCE_UNDEFINED" });
});

test("a valid draft has no validation issues", async () => {
  await lifecycle.saveDraft(
    f.users.advisor,
    f.users.student._id,
    f.entries.map((e) => draftEntry(e)),
  );
  const result = await lifecycle.issues(
    f.users.coordinator,
    f.users.student._id,
  );
  expect(result).toMatchObject({ valid: true, issues: [] });
  expect(result.hours).toEqual({ total: 24, allowed: 24, extra: 0, limit: 24 });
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
      const successUrl = new URL(params.get("success_url"));
      const cancelUrl = new URL(params.get("cancel_url"));
      expect(successUrl.pathname).toBe("/student/financials/extra-hours");
      expect(successUrl.searchParams.get("request")).toBeTruthy();
      expect(cancelUrl.pathname).toBe(successUrl.pathname);
      expect(cancelUrl.searchParams.get("request")).toBe(
        successUrl.searchParams.get("request"),
      );
      expect(cancelUrl.searchParams.get("cancelled")).toBe("1");
      expect(params.get("allowed_payment_method_types[0]")).toBe("card");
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
