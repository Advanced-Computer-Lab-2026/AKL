require("./setupEnv");
const {
  test,
  describe,
  before: beforeAll,
  after: afterAll,
  beforeEach,
} = require("node:test");
const { expect } = require("expect");
const jest = require("jest-mock");
const testEach = (cases) => (name, work) => {
  for (const value of cases) test(name.replace("%s", value), () => work(value));
};
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const M = require("../src/models");
const app = require("../src/app");
const swaps = require("../src/services/scheduleSwapRequest.service");
const changes = require("../src/services/slotChangeRequest.service");
const copies = require("../src/services/courseOfferingCopy.service");
const lifecycle = require("../src/services/advisingLifecycle.service");
const { SLOT_FIELDS } = require("../src/services/scheduleEntry.service");

let repl, f;
const id = () => new mongoose.Types.ObjectId();
const auth = (u) => ({
  Authorization: `Bearer ${jwt.sign({ sub: String(u._id) }, process.env.JWT_SECRET)}`,
});
const url = "/api/schedules/me/swap-requests";
const changeUrl = "/api/schedules/me/change-requests";
beforeAll(async () => {
  repl = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  await mongoose.connect(repl.getUri());
  await Promise.all(Object.values(M).map((m) => m.init()));
});
afterAll(async () => {
  await mongoose.disconnect();
  if (repl) await repl.stop();
});
beforeEach(async () => {
  await Promise.all(Object.values(M).map((m) => m.deleteMany({})));
  const now = Date.now();
  const term = await M.AcademicTerm.create({
    createdBy: id(),
    academicYear: "2026-2027",
    season: "WINTER",
    termStart: new Date(now - 86400000),
    termEnd: new Date(now + 90 * 86400000),
    teachingStart: new Date(now - 86400000),
    teachingEnd: new Date(now + 80 * 86400000),
    advisingDeadline: new Date(now + 86400000),
    swapDeadline: new Date(now + 86400000),
  });
  const users = {};
  for (const [i, name] of [
    "alice",
    "bob",
    "carol",
    "advising",
    "advisor",
    "coordinator",
    "admin",
  ].entries()) {
    const role =
      name === "admin"
        ? "ADMINISTRATOR"
        : name === "coordinator"
          ? "COORDINATOR"
          : name === "advisor"
            ? "ADVISOR"
            : "STUDENT";
    users[name] = {
      _id: id(),
      role,
      isActive: true,
      fullName: `PRIVATE ${name}`,
      email: `${name}@example.test`,
      passwordHash: "test",
      ...(role === "STUDENT"
        ? {
            studentProfile: {
              studentId: `55-100${i}`,
              studentType: name === "advising" ? "ADVISING" : "NORMAL",
              major: "CS",
              currentSemester: 5,
              studyGroup: "1",
              academicStanding: "GOOD_ACADEMIC_STANDING",
              gpa: 2,
            },
          }
        : {}),
      ...(role === "ADVISOR"
        ? { advisorProfile: { advisingStatus: "ACTIVE" } }
        : {}),
    };
  }
  users.advising.studentProfile.advisorHistory = [{
    advisor: users.advisor._id, assignedAt: new Date(), assignedBy: users.coordinator._id,
  }];
  await M.User.collection.insertMany(Object.values(users));
  const course = await M.Course.create({
    createdBy: id(),
    code: "CS101",
    name: "Testing",
    lectureHours: 4,
    tutorialHours: 4,
    labHours: 4,
    courseType: "CORE",
    majors: ["CS"],
    recommendedSemester: 5,
    offeringSeasons: ["WINTER"],
  });
  const instructor = await M.Instructor.create({
    fullName: "Instructor",
    email: "instructor@example.test",
  });
  const offering = await M.CourseOffering.create({
    createdBy: id(),
    course: course._id,
    term: term._id,
    publicationStatus: "PUBLISHED",
    instructors: [instructor._id],
    eligibleGroups: [{ major: "CS", semester: 5 }],
  });
  const entries = {},
    templates = {};
  for (const groupNumber of [1, 2, 3]) {
    const entry = { course: course._id, offering: offering._id };
    for (const [i, [field, type]] of SLOT_FIELDS.entries()) {
      const slot = await M.SlotGroup.create({
        term: term._id,
        offering: offering._id,
        type,
        groupNumber: groupNumber * 10 + (field.endsWith("2") ? 1 : 0),
        day: "MONDAY",
        startTime: `${String(i + 8).padStart(2, "0")}:00`,
        endTime: `${String(i + 9).padStart(2, "0")}:00`,
        room: `R${groupNumber}-${i}`,
        maxCapacity: 20,
        assignedCount: groupNumber === 1 ? 1 : groupNumber === 2 ? 2 : 0,
      });
      entry[field] = slot._id;
    }
    entries[groupNumber] = entry;
    const group = await M.GroupSchedule.create({
      createdBy: id(),
      term: term._id,
      major: "CS",
      semester: 5,
      groupNumber,
      entries: [entry],
    });
    templates[groupNumber] = await M.ScheduleTemplate.create({
      createdBy: id(),
      term: term._id,
      groupSchedule: group._id,
      templateIdentifier: `${groupNumber}`,
      publicationStatus: "PUBLISHED",
      entries: [entry],
    });
  }
  const schedules = {};
  for (const name of ["alice", "bob", "carol", "advising"]) {
    const group = name === "alice" || name === "advising" ? 1 : 2;
    schedules[name] = await M.Schedule.create({
      student: users[name]._id,
      term: term._id,
      scheduleType: name === "advising" ? "ADVISING" : "STANDARD",
      workflowStatus:
        name === "advising" ? "READY_FOR_STUDENT_REVIEW" : "SCHEDULE_ASSIGNED",
      groupNumber: group,
      template: templates[group]._id,
      entries: [entries[group]],
    });
    if (name !== "advising")
      await M.CourseEnrollment.create({
        student: users[name]._id,
        term: term._id,
        course: course._id,
        status: "IN_PROGRESS",
        creditHours: 12,
      });
  }
  f = {
    term,
    users,
    course,
    instructor,
    offering,
    entries,
    templates,
    schedules,
  };
});
const post = (user, path, body) =>
  request(app).post(path).set(auth(user)).send(body);
const createSwap = () => swaps.create(f.users.alice, [{groupNumber:2,tutorialNumber:2},{groupNumber:3,tutorialNumber:3}]);
const confirmSwap = async (actor, requestId) => {
  const preview = await swaps.compare(actor, requestId);
  return swaps.complete(actor, requestId, preview.comparisonVersion);
};
const changeBody = () => ({
  courseId: String(f.course._id),
  componentType: "LECTURE",
  currentSlotId: String(f.entries[1].lectureSlot2),
  preferenceNote: "Prefer group 3 on Tuesday",
});
const newSlot = () =>
  M.SlotGroup.create({
    term: f.term._id,
    offering: f.offering._id,
    type: "LECTURE",
    groupNumber: 99,
    day: "TUESDAY",
    startTime: "10:00",
    endTime: "11:00",
    room: "NEW",
    maxCapacity: 20,
  });

describe("REQ 24 offering duplication", () => {
  const source = async (season) =>
    M.AcademicTerm.create({
      createdBy: id(),
      ...f.term.toObject(),
      _id: id(),
      academicYear: "2024-2025",
      season,
      termStart: new Date("2024-01-01"),
      termEnd: new Date("2024-04-01"),
    });
  testEach(["WINTER", "SPRING", "SUMMER"])(
    "copies %s structure as fresh drafts, skips existing, flags room and instructor conflicts",
    async (season) => {
      const previous = await source(season);
      const extra = await M.Course.create({
        createdBy: id(),
        ...f.course.toObject(),
        _id: id(),
        code: "CS202",
      });
      const original = await M.CourseOffering.create({
        createdBy: id(),
        course: extra._id,
        term: previous._id,
        publicationStatus: "PUBLISHED",
        instructors: [f.instructor._id],
        eligibleGroups: [{ major: "DMET", semester: 7 }],
      });
      await M.CourseOffering.create({
        createdBy: id(),
        course: f.course._id,
        term: previous._id,
      }); // already in target
      for (const [i, type] of ["LECTURE", "TUTORIAL", "LAB"].entries())
        await M.SlotGroup.create({
          offering: original._id,
          term: previous._id,
          type,
          groupNumber: 1,
          day: "MONDAY",
          startTime: `${String(i + 8).padStart(2, "0")}:00`,
          endTime: `${String(i + 9).padStart(2, "0")}:00`,
          room: `R1-${i}`,
          maxCapacity: 42,
          assignedCount: 17,
        });
      const before = (
        await M.CourseOffering.findById(f.offering._id)
      ).toObject();
      const result = await copies.duplicateOfferings(f.users.admin, {
        sourceAcademicYear: previous.academicYear,
        sourceSeason: season,
        targetTermId: f.term._id,
      });
      expect(result.copied).toHaveLength(1);
      expect(result.skipped).toHaveLength(1);
      const copy = await M.CourseOffering.findById(result.copied[0].offering);
      expect(copy.publicationStatus).toBe("UNPUBLISHED");
      expect(copy.instructors.map(String)).toEqual([String(f.instructor._id)]);
      expect(copy.eligibleGroups[0]).toMatchObject({
        major: "DMET",
        semester: 7,
      });
      const slots = await M.SlotGroup.find({ offering: copy._id });
      expect(slots).toHaveLength(3);
      for (const slot of slots) {
        expect(slot.assignedCount).toBe(0);
        expect(slot.remainingCapacity).toBe(42);
        expect(String(slot.term)).toBe(String(f.term._id));
      }
      expect(result.conflicts.some((c) => c.kinds.includes("ROOM"))).toBe(true);
      expect(result.conflicts.some((c) => c.kinds.includes("INSTRUCTOR"))).toBe(
        true,
      );
      expect(
        (await M.CourseOffering.findById(f.offering._id)).toObject(),
      ).toEqual(before);
      expect(await M.Schedule.countDocuments()).toBe(4);
      expect(await M.CourseEnrollment.countDocuments()).toBe(3);
      expect(await M.ScheduleSwapRequest.countDocuments()).toBe(0);
      expect(await M.SlotChangeRequest.countDocuments()).toBe(0);
      expect(await M.ActivityLog.countDocuments()).toBe(0);
      expect(
        (
          await copies.duplicateOfferings(f.users.admin, {
            sourceAcademicYear: previous.academicYear,
            sourceSeason: season,
            targetTermId: f.term._id,
          })
        ).copied,
      ).toHaveLength(0);
      // Scheduling rejects the unpublished copy until an administrator publishes it.
      await expect(
        require("../src/services/scheduleEntry.service").resolveEntries(
          f.term._id,
          [{ offering: copy._id }],
        ),
      ).rejects.toMatchObject({ code: "OFFERING_NOT_FOUND" });
    },
  );
  test("rejects unauthorized callers and non-previous or missing terms", async () => {
    const body = {
      sourceAcademicYear: f.term.academicYear,
      sourceSeason: f.term.season,
      targetTermId: String(f.term._id),
    };
    expect(
      (await post(f.users.coordinator, "/api/course-offerings/duplicate", body))
        .status,
    ).toBe(403);
    expect(
      (await post(f.users.admin, "/api/course-offerings/duplicate", body))
        .status,
    ).toBe(400);
    expect(
      (
        await post(f.users.admin, "/api/course-offerings/duplicate", {
          ...body,
          targetTermId: String(id()),
        })
      ).status,
    ).toBe(404);
  });
  test("rolls back offering and slot creation on failure", async () => {
    const previous = await source("WINTER");
    const extra = await M.Course.create({
      createdBy: id(),
      ...f.course.toObject(),
      _id: id(),
      code: "CS202",
    });
    const o = await M.CourseOffering.create({
      createdBy: id(),
      course: extra._id,
      term: previous._id,
    });
    await M.SlotGroup.create({
      ...(await M.SlotGroup.findById(f.entries[1].lectureSlot)).toObject(),
      _id: id(),
      offering: o._id,
      term: previous._id,
    });
    const spy = jest
      .spyOn(M.SlotGroup, "insertMany")
      .mockRejectedValueOnce(new Error("injected failure"));
    await expect(
      copies.duplicateOfferings(f.users.admin, {
        sourceAcademicYear: previous.academicYear,
        sourceSeason: "WINTER",
        targetTermId: f.term._id,
      }),
    ).rejects.toThrow("injected failure");
    spy.mockRestore();
    expect(
      await M.CourseOffering.countDocuments({
        course: extra._id,
        term: f.term._id,
      }),
    ).toBe(0);
  });
});

describe("REQ 35-38 tutorial swaps", () => {
  test("35 populates locked current data, accepts multiple tutorials, and allows one active request", async () => {
    const context = await request(app)
      .get(`${url}/context`)
      .set(auth(f.users.alice));
    expect(context.body.data.current.groupNumber).toBe(1);
    expect(context.body.data.current.week.MONDAY).toHaveLength(6);
    expect(context.body.data.eligibleTutorials).toEqual([2, 3]);
    const r = await post(f.users.alice, url, { desiredTutorialAssignments: [{groupNumber:2,tutorialNumber:2},{groupNumber:3,tutorialNumber:3}] });
    expect(r.status).toBe(201);
    expect(r.body.data.current.groupNumber).toBe(1);
    expect(r.body.data.desiredTutorials).toEqual([2, 3]);
    expect(
      (await post(f.users.alice, url, { desiredTutorialAssignments: [{groupNumber:2,tutorialNumber:2}] })).status,
    ).toBe(409);
    expect(
      (
        await post(f.users.bob, url, {
          desiredTutorialAssignments: [{groupNumber:1,tutorialNumber:1}],
          current: { groupNumber: 99 },
        })
      ).status,
    ).toBe(400);
  });
  test("35 rejects wrong roles/types, empty or ineligible tutorials, missing and unprocessed schedules, and deadlines", async () => {
    expect(
      (await post(f.users.admin, url, { desiredTutorialAssignments: [{groupNumber:2,tutorialNumber:2}] })).status,
    ).toBe(403);
    expect(
      (await post(f.users.advising, url, { desiredTutorialAssignments: [{groupNumber:2,tutorialNumber:2}] })).status,
    ).toBe(403);
    expect((await post(f.users.alice, url, { desiredTutorialAssignments: [] })).status).toBe(
      400,
    );
    expect(
      (await post(f.users.alice, url, { desiredTutorialAssignments: [{groupNumber:1,tutorialNumber:1},{groupNumber:99,tutorialNumber:99}] })).status,
    ).toBe(400);
    await M.Schedule.updateOne(
      { _id: f.schedules.alice._id },
      { $set: { workflowStatus: "DRAFT" } },
    );
    await expect(createSwap()).rejects.toMatchObject({
      code: "SCHEDULE_NOT_PROCESSED",
    });
    await M.Schedule.deleteOne({ _id: f.schedules.alice._id });
    await expect(createSwap()).rejects.toMatchObject({
      code: "SCHEDULE_NOT_PROCESSED",
    });
    await M.AcademicTerm.updateOne(
      { _id: f.term._id },
      { $set: { swapDeadline: new Date(Date.now() - 1) } },
    );
    expect((await post(f.users.bob, url, { desiredTutorialAssignments: [{groupNumber:1,tutorialNumber:1}] })).status).toBe(
      409,
    );
  });
  test("36 shows complete anonymous eligible requests, hides wrong tutorials, subjects, term, unprocessed schedules", async () => {
    await swaps.create(f.users.alice, [{groupNumber:2,tutorialNumber:2}]);
    const r = await request(app).get(`${url}/open`).set(auth(f.users.bob));
    expect(r.body.data).toHaveLength(1);
    expect(r.body.data[0].current.week.MONDAY).toHaveLength(6);
    const text = JSON.stringify(r.body);
    for (const secret of [
      "PRIVATE alice",
      f.users.alice.email,
      String(f.users.alice._id),
      String(f.schedules.alice._id),
    ])
      expect(text).not.toContain(secret);
    expect(await swaps.listOpen(f.users.alice)).toEqual([]);
    await M.Schedule.updateOne(
      { _id: f.schedules.bob._id },
      { $set: { tutorialNumber: 3 } },
    );
    expect(await swaps.listOpen(f.users.bob)).toEqual([]);
    await M.Schedule.updateOne(
      { _id: f.schedules.bob._id },
      { $set: { tutorialNumber: 2, workflowStatus: "DRAFT" } },
    );
    expect(await swaps.listOpen(f.users.bob)).toEqual([]);
    await M.Schedule.updateOne(
      { _id: f.schedules.bob._id },
      { $set: { workflowStatus: "SCHEDULE_ASSIGNED", entries: [] } },
    );
    expect(await swaps.listOpen(f.users.bob)).toEqual([]);
    await M.Schedule.updateOne(
      { _id: f.schedules.bob._id },
      { $set: { entries: [f.entries[2]], term: id() } },
    );
    expect(await swaps.listOpen(f.users.bob)).toEqual([]);
  });
  test("37 exchanges tutorial slots atomically, preserves registrations and counts, only one concurrent completion wins", async () => {
    const r = await createSwap();
    const registrations = await M.CourseEnrollment.find().lean();
    const seats = (await M.SlotGroup.find().sort({ _id: 1 })).map((s) => [
      String(s._id),
      s.assignedCount,
    ]);
    const results = await Promise.allSettled([
      confirmSwap(f.users.bob, r.id),
      confirmSwap(f.users.carol, r.id),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    const winner = results[0].status === "fulfilled" ? "bob" : "carol",
      loser = winner === "bob" ? "carol" : "bob";
    const alice = await M.Schedule.findById(f.schedules.alice._id),
      other = await M.Schedule.findById(f.schedules[winner]._id);
    expect(alice.groupNumber).toBe(1);
    expect(other.groupNumber).toBe(2);
    expect(alice.tutorialNumber).toBe(2);
    expect(other.tutorialNumber).toBe(1);
    for (const [field, type] of SLOT_FIELDS) {
      expect(String(alice.entries[0][field])).toBe(String(f.entries[type === "TUTORIAL" ? 2 : 1][field]));
      expect(String(other.entries[0][field])).toBe(String(f.entries[type === "TUTORIAL" ? 1 : 2][field]));
    }
    expect(
      (await M.Schedule.findById(f.schedules[loser]._id)).groupNumber,
    ).toBe(2);
    expect(await M.CourseEnrollment.find().lean()).toEqual(registrations);
    expect(
      (await M.SlotGroup.find().sort({ _id: 1 })).map((s) => [
        String(s._id),
        s.assignedCount,
      ]),
    ).toEqual(seats);
    expect((await swaps.history(f.users[winner]))[0].status).toBe("COMPLETED");
    await expect(confirmSwap(f.users[loser], r.id)).rejects.toMatchObject({
      code: "SWAP_INELIGIBLE",
    });
  });
  test("37 accepts identical course-code sets with different catalogue ids and preserves course references", async () => {
    const duplicate = await M.Course.create({
      createdBy: id(),
      ...f.course.toObject(),
      _id: id(),
      majors: ["DMET"],
    });
    await M.Schedule.updateOne(
      { _id: f.schedules.bob._id },
      { $set: { "entries.0.course": duplicate._id } },
    );
    const r = await createSwap();
    await confirmSwap(f.users.bob, r.id);
    expect(
      String(
        (await M.Schedule.findById(f.schedules.bob._id)).entries[0].course,
      ),
    ).toBe(String(duplicate._id));
    expect(
      String(
        (await M.Schedule.findById(f.schedules.alice._id)).entries[0].course,
      ),
    ).toBe(String(f.course._id));
  });
  test("37 rolls back both schedules and request if a write fails", async () => {
    const r = await createSwap();
    const spy = jest
      .spyOn(M.ScheduleSwapRequest.prototype, "save")
      .mockRejectedValueOnce(new Error("injected failure"));
    await expect(confirmSwap(f.users.bob, r.id)).rejects.toThrow(
      "injected failure",
    );
    spy.mockRestore();
    expect((await M.Schedule.findById(f.schedules.alice._id)).groupNumber).toBe(
      1,
    );
    expect((await M.Schedule.findById(f.schedules.bob._id)).groupNumber).toBe(
      2,
    );
    expect((await M.ScheduleSwapRequest.findById(r.id)).status).toBe("OPEN");
  });
  testEach([
    "deadline",
    "withdrawn",
    "desired",
    "subjects",
    "term",
    "unprocessed",
    "requester-unprocessed",
    "stale",
  ])("37 revalidates %s before completing", async (reason) => {
    const r = await createSwap();
    if (reason === "deadline")
      await M.AcademicTerm.updateOne(
        { _id: f.term._id },
        { $set: { swapDeadline: new Date(Date.now() - 1) } },
      );
    if (reason === "withdrawn") await swaps.withdraw(f.users.alice, r.id);
    if (reason === "desired")
      await M.Schedule.updateOne(
        { _id: f.schedules.bob._id },
        { $set: { tutorialNumber: 99 } },
      );
    if (reason === "subjects") {
      const c = await M.Course.create({
        createdBy: id(),
        ...f.course.toObject(),
        _id: id(),
        code: "OTHER",
      });
      await M.Schedule.updateOne(
        { _id: f.schedules.bob._id },
        { $set: { "entries.0.course": c._id } },
      );
    }
    if (reason === "term")
      await M.Schedule.updateOne(
        { _id: f.schedules.bob._id },
        { $set: { term: id() } },
      );
    if (reason === "unprocessed")
      await M.Schedule.updateOne(
        { _id: f.schedules.bob._id },
        { $set: { workflowStatus: "DRAFT" } },
      );
    if (reason === "requester-unprocessed")
      await M.Schedule.updateOne(
        { _id: f.schedules.alice._id },
        { $set: { workflowStatus: "DRAFT" } },
      );
    if (reason === "stale")
      await M.Schedule.updateOne(
        { _id: f.schedules.alice._id },
        { $set: { template: f.templates[3]._id } },
      );
    await expect(confirmSwap(f.users.bob, r.id)).rejects.toBeInstanceOf(
      Error,
    );
    expect((await M.Schedule.findById(f.schedules.alice._id)).groupNumber).toBe(
      1,
    );
    expect((await M.Schedule.findById(f.schedules.bob._id)).groupNumber).toBe(
      2,
    );
  });
  test("38 shows own Open, Withdrawn, Expired and Completed histories with both tutorial details", async () => {
    const first = await createSwap();
    expect((await swaps.history(f.users.alice))[0].status).toBe("OPEN");
    await expect(swaps.withdraw(f.users.bob, first.id)).rejects.toMatchObject({
      statusCode: 404,
    });
    await swaps.withdraw(f.users.alice, first.id);
    await createSwap();
    await M.AcademicTerm.updateOne(
      { _id: f.term._id },
      { $set: { swapDeadline: new Date(Date.now() - 1) } },
    );
    let h = await swaps.history(f.users.alice);
    expect(h.map((r) => r.status).sort()).toEqual(["EXPIRED", "WITHDRAWN"]);
    await M.AcademicTerm.updateOne(
      { _id: f.term._id },
      { $set: { swapDeadline: new Date(Date.now() + 86400000) } },
    );
    const next = await createSwap();
    await confirmSwap(f.users.bob, next.id);
    h = await swaps.history(f.users.alice);
    expect(h.find((r) => r.status === "COMPLETED")).toMatchObject({
      current: { groupNumber: 1 },
      counterpart: { groupNumber: 2 },
    });
    expect(await swaps.history(f.users.carol)).toEqual([]);
  });
});

describe("REQ 39 withdraw my own open swap request", () => {
  test("withdraws an owned open request and leaves assignments and seat counts unchanged", async () => {
    const r = await createSwap();
    const before = await M.Schedule.findById(f.schedules.alice._id).lean();
    const seats = await M.SlotGroup.find().sort({ _id: 1 }).lean();
    const response = await post(f.users.alice, `${url}/${r.id}/withdraw`, {});
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe("WITHDRAWN");
    expect((await M.ScheduleSwapRequest.findById(r.id)).status).toBe(
      "WITHDRAWN",
    );
    const after = await M.Schedule.findById(before._id).lean();
    expect(after.workflowStatus).toBe("SWAP_WITHDRAWN");
    expect(after.entries).toEqual(before.entries);
    expect(after.groupNumber).toBe(before.groupNumber);
    expect(
      (await M.SlotGroup.find().sort({ _id: 1 }).lean()).map(
        (s) => s.assignedCount,
      ),
    ).toEqual(seats.map((s) => s.assignedCount));
  });

  for (const status of ["COMPLETED", "WITHDRAWN", "EXPIRED"]) {
    test(`rejects withdrawal of a ${status} swap`, async () => {
      const r = await createSwap();
      await M.ScheduleSwapRequest.updateOne(
        { _id: r.id },
        { $set: { status } },
      );
      const response = await post(f.users.alice, `${url}/${r.id}/withdraw`, {});
      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe("SWAP_NOT_OPEN");
      expect((await M.ScheduleSwapRequest.findById(r.id)).status).toBe(status);
    });
  }

  test("does not allow another student to withdraw or disclose a request", async () => {
    const r = await createSwap();
    const response = await post(f.users.bob, `${url}/${r.id}/withdraw`, {});
    expect(response.status).toBe(404);
    expect((await M.ScheduleSwapRequest.findById(r.id)).status).toBe("OPEN");
  });

  test("revalidates expiry even when the client still shows Open", async () => {
    const r = await createSwap();
    await M.AcademicTerm.updateOne(
      { _id: f.term._id },
      { $set: { swapDeadline: new Date(Date.now() - 1) } },
    );
    expect(
      (await post(f.users.alice, `${url}/${r.id}/withdraw`, {})).status,
    ).toBe(409);
    const history = await request(app).get(url).set(auth(f.users.alice));
    expect(history.body.data[0].status).toBe("EXPIRED");
    expect((await M.ScheduleSwapRequest.findById(r.id)).status).toBe("EXPIRED");
  });

  test("validates authentication, role, missing IDs, and malformed IDs", async () => {
    const r = await createSwap();
    expect((await request(app).post(`${url}/${r.id}/withdraw`)).status).toBe(
      401,
    );
    for (const actor of [
      f.users.advising,
      f.users.advisor,
      f.users.coordinator,
      f.users.admin,
    ]) {
      expect((await post(actor, `${url}/${r.id}/withdraw`, {})).status).toBe(
        403,
      );
    }
    expect(
      (await post(f.users.alice, `${url}/invalid/withdraw`, {})).status,
    ).toBe(400);
    expect(
      (await post(f.users.alice, `${url}/${id()}/withdraw`, {})).status,
    ).toBe(404);
  });

  test("only one concurrent withdrawal succeeds", async () => {
    const r = await createSwap();
    const results = await Promise.all(
      [1, 2].map(() => post(f.users.alice, `${url}/${r.id}/withdraw`, {})),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await M.ScheduleSwapRequest.findById(r.id)).status).toBe(
      "WITHDRAWN",
    );
  });
});

// Seed existing records directly: these tests exercise history and withdrawal,
// not the out-of-scope slot-change submission workflow (Req 40).
const seedChange = (status, extra = {}) =>
  M.SlotChangeRequest.create({
    student: f.users.advising._id,
    term: f.term._id,
    schedule: f.schedules.advising._id,
    course: f.course._id,
    offering: f.offering._id,
    componentType: "LECTURE",
    slotField: "lectureSlot2",
    currentSlot: f.entries[1].lectureSlot2,
    preferenceNote: "Prefer Tuesday",
    status,
    ...extra,
  });
const seedPendingChange = async () => {
  await M.Schedule.updateOne(
    { _id: f.schedules.advising._id },
    { $set: { workflowStatus: "CHANGE_REQUEST_PENDING" } },
  );
  return seedChange("PENDING");
};
const otherAdvisingStudent = async () => {
  const user = {
    ...f.users.advising,
    _id: id(),
    email: "other-advising@example.test",
    studentProfile: {
      ...f.users.advising.studentProfile,
      studentId: "56-99999",
    },
  };
  await M.User.collection.insertOne(user);
  return user;
};

describe("REQ 41 own slot-change request history", () => {
  test("returns all four statuses, course details, submission dates, responses and approved replacements", async () => {
    for (const [index, status] of [
      "WITHDRAWN",
      "REJECTED",
      "APPROVED",
      "PENDING",
    ].entries()) {
      await seedChange(status, {
        createdAt: new Date(Date.now() - (4 - index) * 60000),
        ...(status === "APPROVED"
          ? {
              response: "Tuesday approved",
              respondedBy: f.users.coordinator._id,
              replacementSlot: f.entries[2].lectureSlot2,
            }
          : {}),
        ...(status === "REJECTED"
          ? {
              response: "Keep the assigned lecture",
              respondedBy: f.users.advisor._id,
            }
          : {}),
      });
    }
    const other = await otherAdvisingStudent();
    await seedChange("WITHDRAWN", {
      student: other._id,
      preferenceNote: "PRIVATE OTHER REQUEST",
    });
    const response = await request(app)
      .get(changeUrl)
      .set(auth(f.users.advising));
    expect(response.status).toBe(200);
    const { requests } = response.body.data;
    const originalSlot = await M.SlotGroup.findById(
      f.entries[1].lectureSlot2,
    ).lean();
    expect(requests.map((r) => r.status)).toEqual([
      "PENDING",
      "APPROVED",
      "REJECTED",
      "WITHDRAWN",
    ]);
    expect(JSON.stringify(requests)).not.toContain("PRIVATE OTHER REQUEST");
    for (const r of requests) {
      expect(r.student).toBe(String(f.users.advising._id));
      expect(r.course).toMatchObject({ code: "CS101", name: "Testing" });
      expect(r.componentType).toBe("LECTURE");
      expect(r.currentSlot).toMatchObject({
        _id: String(originalSlot._id),
        day: originalSlot.day,
        startTime: originalSlot.startTime,
        endTime: originalSlot.endTime,
      });
      expect(r.preferenceNote).toBe("Prefer Tuesday");
      expect(Number.isNaN(Date.parse(r.createdAt))).toBe(false);
    }
    expect(requests.find((r) => r.status === "APPROVED")).toMatchObject({
      response: "Tuesday approved",
      replacementSlot: { _id: String(f.entries[2].lectureSlot2) },
    });
    expect(requests.find((r) => r.status === "REJECTED").response).toBe(
      "Keep the assigned lecture",
    );
    await M.SlotChangeRequest.updateOne(
      { _id: requests[0]._id },
      { $set: { status: "REJECTED", response: "Latest advisor response" } },
    );
    const refreshed = await request(app)
      .get(changeUrl)
      .set(auth(f.users.advising));
    expect(
      refreshed.body.data.requests.find((r) => r._id === requests[0]._id),
    ).toMatchObject({
      status: "REJECTED",
      response: "Latest advisor response",
    });
  });

  test("does not accept a different student identity from the client", async () => {
    const other = await otherAdvisingStudent();
    await seedChange("WITHDRAWN", { student: other._id });
    const response = await request(app)
      .get(`${changeUrl}?studentId=${other._id}`)
      .set(auth(f.users.advising));
    expect(response.status).toBe(200);
    expect(response.body.data.requests).toEqual([]);
    await expect(
      changes.list(f.users.advising, other._id),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(
      (
        await request(app)
          .get(`/api/students/${other._id}/schedule/change-requests`)
          .set(auth(f.users.advising))
      ).status,
    ).toBe(403);
  });

  test("returns an empty list and enforces advising-student access", async () => {
    expect(
      (await request(app).get(changeUrl).set(auth(f.users.advising))).body.data
        .requests,
    ).toEqual([]);
    expect((await request(app).get(changeUrl)).status).toBe(401);
    for (const actor of [
      f.users.alice,
      f.users.advisor,
      f.users.coordinator,
      f.users.admin,
    ]) {
      expect((await request(app).get(changeUrl).set(auth(actor))).status).toBe(
        403,
      );
    }
  });

  test("history remains available without a current term or current schedule", async () => {
    await seedChange("WITHDRAWN");
    await M.Schedule.deleteMany({ student: f.users.advising._id });
    await M.AcademicTerm.updateOne(
      { _id: f.term._id },
      { $set: { termStart: new Date(Date.now() + 86400000) } },
    );
    const response = await request(app)
      .get(changeUrl)
      .set(auth(f.users.advising));
    expect(response.status).toBe(200);
    expect(response.body.data.requests).toHaveLength(1);
    expect(response.body.data.canRequest).toBe(false);
    expect(response.body.data.advisingDeadline).toBeNull();
  });
});

describe("REQ 42 withdraw my pending slot-change request", () => {
  test("withdraws an owned pending request atomically without changing slots", async () => {
    const r = await seedPendingChange();
    const before = await M.Schedule.findById(f.schedules.advising._id).lean();
    const response = await post(
      f.users.advising,
      `${changeUrl}/${r._id}/withdraw`,
      {},
    );
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe("WITHDRAWN");
    expect((await M.SlotChangeRequest.findById(r._id)).status).toBe(
      "WITHDRAWN",
    );
    const after = await M.Schedule.findById(before._id).lean();
    expect(after.entries).toEqual(before.entries);
    expect(after.workflowStatus).toBe("READY_FOR_STUDENT_REVIEW");
  });

  for (const status of ["APPROVED", "REJECTED", "WITHDRAWN"]) {
    test(`rejects withdrawal of a ${status} slot-change request`, async () => {
      const r = await seedChange(status);
      const response = await post(
        f.users.advising,
        `${changeUrl}/${r._id}/withdraw`,
        {},
      );
      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe("REQUEST_NOT_PENDING");
      expect((await M.SlotChangeRequest.findById(r._id)).status).toBe(status);
    });
  }

  test("does not allow another advising student to withdraw the request", async () => {
    const r = await seedPendingChange();
    const other = await otherAdvisingStudent();
    expect(
      (await post(other, `${changeUrl}/${r._id}/withdraw`, {})).status,
    ).toBe(404);
    expect((await M.SlotChangeRequest.findById(r._id)).status).toBe("PENDING");
  });

  test("validates authentication, roles, and invalid or missing IDs", async () => {
    const r = await seedPendingChange();
    expect(
      (await request(app).post(`${changeUrl}/${r._id}/withdraw`)).status,
    ).toBe(401);
    for (const actor of [
      f.users.alice,
      f.users.advisor,
      f.users.coordinator,
      f.users.admin,
    ]) {
      expect(
        (await post(actor, `${changeUrl}/${r._id}/withdraw`, {})).status,
      ).toBe(403);
    }
    expect(
      (await post(f.users.advising, `${changeUrl}/invalid/withdraw`, {}))
        .status,
    ).toBe(400);
    expect(
      (await post(f.users.advising, `${changeUrl}/${id()}/withdraw`, {}))
        .status,
    ).toBe(404);
  });

  test("only one concurrent withdrawal succeeds", async () => {
    const r = await seedPendingChange();
    const results = await Promise.all(
      [1, 2].map(() =>
        post(f.users.advising, `${changeUrl}/${r._id}/withdraw`, {}),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await M.SlotChangeRequest.findById(r._id)).status).toBe(
      "WITHDRAWN",
    );
  });

  test("allows pending withdrawal after the deadline without requiring a current schedule", async () => {
    const r = await seedPendingChange();
    await M.AcademicTerm.updateOne(
      { _id: f.term._id },
      { $set: { advisingDeadline: new Date(Date.now() - 1) } },
    );
    await M.Schedule.deleteOne({ _id: f.schedules.advising._id });
    expect(
      (await post(f.users.advising, `${changeUrl}/${r._id}/withdraw`, {}))
        .status,
    ).toBe(200);
    expect((await M.SlotChangeRequest.findById(r._id)).status).toBe(
      "WITHDRAWN",
    );
  });

  test("does not revert an already processed schedule while withdrawing a stale pending record", async () => {
    const r = await seedPendingChange();
    await M.Schedule.updateOne(
      { _id: f.schedules.advising._id },
      { $set: { workflowStatus: "PROCESSED", processedAt: new Date() } },
    );
    expect(
      (await post(f.users.advising, `${changeUrl}/${r._id}/withdraw`, {}))
        .status,
    ).toBe(200);
    expect(
      (await M.Schedule.findById(f.schedules.advising._id)).workflowStatus,
    ).toBe("PROCESSED");
  });

  test("rolls back withdrawal if the schedule update fails", async () => {
    const r = await seedPendingChange();
    const spy = jest
      .spyOn(M.Schedule.prototype, "save")
      .mockRejectedValueOnce(new Error("withdrawal failure"));
    try {
      await expect(changes.withdraw(f.users.advising, r._id)).rejects.toThrow(
        "withdrawal failure",
      );
    } finally {
      spy.mockRestore();
    }
    expect((await M.SlotChangeRequest.findById(r._id)).status).toBe("PENDING");
    expect(
      (await M.Schedule.findById(f.schedules.advising._id)).workflowStatus,
    ).toBe("CHANGE_REQUEST_PENDING");
  });
});

describe("REQ 40 advising slot change", () => {
  test("creates a pending request with a note and locked course/component/current slot; never changes a slot directly", async () => {
    const r = await post(f.users.advising, changeUrl, changeBody());
    expect(r.status).toBe(201);
    expect(r.body.data).toMatchObject({
      status: "PENDING",
      slotField: "lectureSlot2",
      preferenceNote: "Prefer group 3 on Tuesday",
    });
    expect(
      String(
        (await M.Schedule.findById(f.schedules.advising._id)).entries[0]
          .lectureSlot2,
      ),
    ).toBe(String(f.entries[1].lectureSlot2));
    await expect(
      lifecycle.change(f.users.advisor, f.users.advising._id, "process"),
    ).rejects.toMatchObject({ code: "INVALID_WORKFLOW_STATE" });
    const listing = await request(app)
      .get(changeUrl)
      .set(auth(f.users.advising));
    // Another slot can still get its own request; the same slot can't get a second one.
    expect(listing.body.data.canRequest).toBe(true);
    expect(listing.body.data.requests).toHaveLength(1);
    expect((await post(f.users.advising, changeUrl, changeBody())).body.error.code).toBe("DUPLICATE_REQUEST");
  });
  test("enforces role, review status, deadline, and actual assigned slot server-side", async () => {
    expect((await post(f.users.alice, changeUrl, changeBody())).status).toBe(
      403,
    );
    expect((await post(f.users.admin, changeUrl, changeBody())).status).toBe(
      403,
    );
    expect(
      (
        await post(f.users.advising, changeUrl, {
          ...changeBody(),
          currentSlotId: String(f.entries[2].lectureSlot),
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await post(f.users.advising, changeUrl, {
          ...changeBody(),
          replacementSlotId: String(id()),
        })
      ).status,
    ).toBe(400);
    for (const status of [
      "DRAFT",
      "REOPENED",
      "PROCESSED",
      "READY_TO_PROCESS",
    ]) {
      await M.Schedule.updateOne(
        { _id: f.schedules.advising._id },
        { $set: { workflowStatus: status } },
      );
      expect(
        (await post(f.users.advising, changeUrl, changeBody())).status,
      ).toBe(409);
    }
    await M.Schedule.updateOne(
      { _id: f.schedules.advising._id },
      { $set: { workflowStatus: "READY_FOR_STUDENT_REVIEW" } },
    );
    await M.AcademicTerm.updateOne(
      { _id: f.term._id },
      { $set: { advisingDeadline: new Date(Date.now() - 1) } },
    );
    expect((await post(f.users.advising, changeUrl, changeBody())).status).toBe(
      409,
    );
  });
  test("supports Withdrawn, Rejected and Approved with staff responses and a validated replacement", async () => {
    let r = await changes.create(f.users.advising, changeBody());
    await expect(changes.withdraw(f.users.alice, r._id)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await changes.withdraw(f.users.advising, r._id);
    r = await changes.create(f.users.advising, changeBody());
    await changes.decide(f.users.advisor, r._id, {
      status: "REJECTED",
      response: "Keep the current lecture",
    });
    r = await changes.create(f.users.advising, changeBody());
    const replacement = await newSlot();
    await expect(
      changes.decide(f.users.advising, r._id, {
        status: "APPROVED",
        replacementSlotId: replacement._id,
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      changes.decide(f.users.coordinator, r._id, {
        status: "APPROVED",
        replacementSlotId: f.entries[1].labSlot,
      }),
    ).rejects.toMatchObject({ code: "INVALID_REPLACEMENT" });
    await changes.decide(f.users.coordinator, r._id, {
      status: "APPROVED",
      response: "Tuesday approved",
      replacementSlotId: replacement._id,
    });
    const schedule = await M.Schedule.findById(f.schedules.advising._id);
    expect(String(schedule.entries[0].lectureSlot2)).toBe(
      String(replacement._id),
    );
    expect(schedule.workflowStatus).toBe("READY_FOR_STUDENT_REVIEW");
    expect(
      (await changes.list(f.users.advising)).requests
        .map((r) => r.status)
        .sort(),
    ).toEqual(["APPROVED", "REJECTED", "WITHDRAWN"]);
    const approved = await M.SlotChangeRequest.findById(r._id);
    expect(approved.response).toBe("Tuesday approved");
    expect(String(approved.replacementSlot)).toBe(String(replacement._id));
  });
  test("approval failure rolls back request and schedule", async () => {
    const r = await changes.create(f.users.advising, changeBody()),
      replacement = await newSlot();
    const spy = jest
      .spyOn(M.Schedule.prototype, "save")
      .mockRejectedValueOnce(new Error("injected failure"));
    await expect(
      changes.decide(f.users.coordinator, r._id, {
        status: "APPROVED",
        replacementSlotId: replacement._id,
      }),
    ).rejects.toThrow("injected failure");
    spy.mockRestore();
    expect((await M.SlotChangeRequest.findById(r._id)).status).toBe("PENDING");
    expect(
      String(
        (await M.Schedule.findById(f.schedules.advising._id)).entries[0]
          .lectureSlot2,
      ),
    ).toBe(String(f.entries[1].lectureSlot2));
  });
});

test("authorization and validation apply to every new HTTP operation", async () => {
  for (const path of [url, `${url}/open`, `${url}/context`, changeUrl]) {
    expect((await request(app).get(path)).status).toBe(401);
    expect((await request(app).get(path).set(auth(f.users.admin))).status).toBe(
      403,
    );
  }
  const r = await createSwap();
  for (const action of ["complete", "withdraw"]) {
    expect(
      (await post(f.users.advising, `${url}/${r.id}/${action}`, {})).status,
    ).toBe(403);
    expect(
      (await post(f.users.admin, `${url}/${r.id}/${action}`, {})).status,
    ).toBe(403);
    expect(
      (await post(f.users.bob, `${url}/invalid/${action}`, {})).status,
    ).toBe(400);
  }
  expect((await post(f.users.bob, `${url}/${r.id}/withdraw`, {})).status).toBe(
    404,
  );
  const c = await changes.create(f.users.advising, changeBody());
  expect(
    (
      await post(
        f.users.bob,
        `/api/schedule-change-requests/${c._id}/decision`,
        { status: "REJECTED" },
      )
    ).status,
  ).toBe(403);
  const staffList = await request(app)
    .get(`/api/students/${f.users.advising._id}/schedule/change-requests`)
    .set(auth(f.users.advisor));
  expect(staffList.status).toBe(200);
  expect(staffList.body.data.requests).toHaveLength(1);
  const replacement = await newSlot();
  expect(
    (
      await post(
        f.users.coordinator,
        `/api/schedule-change-requests/${c._id}/decision`,
        {
          status: "APPROVED",
          replacementSlotId: String(replacement._id),
          response: "Approved",
        },
      )
    ).status,
  ).toBe(200);
});
test("35 concurrent submissions leave only one active request", async () => {
  const results = await Promise.allSettled([createSwap(), createSwap()]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(
    await M.ScheduleSwapRequest.countDocuments({
      student: f.users.alice._id,
      status: "OPEN",
    }),
  ).toBe(1);
});
test("35 supports another eligible tutorial within the current group", async () => {
  const group = await M.GroupSchedule.findOne({
    term: f.term._id,
    groupNumber: 1,
  });
  await M.ScheduleTemplate.create({
    createdBy: f.users.coordinator._id,
    term: f.term._id,
    groupSchedule: group._id,
    templateIdentifier: "99",
    publicationStatus: "PUBLISHED",
    entries: [f.entries[3]],
  });
  expect((await swaps.context(f.users.alice)).eligibleTutorials).toContain(99);
  expect((await swaps.create(f.users.alice, [{groupNumber:1,tutorialNumber:99}])).desiredTutorials).toEqual([99]);
});
test("36 requires an exact course-code set, with neither extra nor missing subjects", async () => {
  await createSwap();
  const extra = await M.Course.create({
    createdBy: f.users.admin._id,
    ...f.course.toObject(),
    _id: id(),
    code: "EXTRA",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 0,
  });
  const offering = await M.CourseOffering.create({
    createdBy: f.users.admin._id,
    term: f.term._id,
    course: extra._id,
    publicationStatus: "PUBLISHED",
  });
  await M.Schedule.updateOne(
    { _id: f.schedules.bob._id },
    { $push: { entries: { course: extra._id, offering: offering._id } } },
  );
  expect(await swaps.listOpen(f.users.bob)).toEqual([]);
  await M.Schedule.updateOne(
    { _id: f.schedules.bob._id },
    { $set: { entries: [{ course: extra._id, offering: offering._id }] } },
  );
  expect(await swaps.listOpen(f.users.bob)).toEqual([]);
});
test("35-37 retain Friday lectures in their original schedules", async () => {
  await M.SlotGroup.updateOne(
    { _id: f.entries[1].lectureSlot2 },
    { $set: { day: "FRIDAY" } },
  );
  expect((await swaps.context(f.users.alice)).current.week.FRIDAY).toHaveLength(
    1,
  );
  const r = await createSwap();
  expect(
    (await swaps.listOpen(f.users.bob))[0].current.week.FRIDAY,
  ).toHaveLength(1);
  const completed = await confirmSwap(f.users.bob, r.id);
  expect(completed.current.week.FRIDAY).toBeUndefined();
});
test("37 completing a request invalidates the completer's stale open request", async () => {
  const own = await swaps.create(f.users.bob, [{groupNumber:1,tutorialNumber:1}]),
    other = await createSwap();
  await confirmSwap(f.users.bob, other.id);
  expect((await M.ScheduleSwapRequest.findById(own.id)).status).toBe(
    "WITHDRAWN",
  );
  expect((await M.Schedule.findById(f.schedules.bob._id)).workflowStatus).toBe(
    "SWAP_COMPLETED",
  );
});
test("24 concurrent copies skip committed offerings instead of duplicating or overwriting", async () => {
  const previous = await M.AcademicTerm.create({
    ...f.term.toObject(),
    _id: id(),
    academicYear: "2024-2025",
    termStart: new Date("2024-01-01"),
    termEnd: new Date("2024-04-01"),
  });
  const extra = await M.Course.create({
    ...f.course.toObject(),
    _id: id(),
    code: "OTHER",
  });
  await M.CourseOffering.create({
    createdBy: f.users.admin._id,
    course: extra._id,
    term: previous._id,
  });
  const body = {
    sourceAcademicYear: previous.academicYear,
    sourceSeason: previous.season,
    targetTermId: f.term._id,
  };
  const results = await Promise.all([
    copies.duplicateOfferings(f.users.admin, body),
    copies.duplicateOfferings(f.users.admin, body),
  ]);
  expect(results.map((r) => r.copied.length).sort()).toEqual([0, 1]);
  expect(
    await M.CourseOffering.countDocuments({
      course: extra._id,
      term: f.term._id,
    }),
  ).toBe(1);
});
test("40 accepts no preference note and rejects full or overlapping replacements", async () => {
  const body = changeBody();
  delete body.preferenceNote;
  const r = await changes.create(f.users.advising, body);
  expect(r.preferenceNote).toBe("");
  const replacement = await newSlot();
  await M.SlotGroup.updateOne(
    { _id: replacement._id },
    { $set: { assignedCount: 20 } },
  );
  await expect(
    changes.decide(f.users.coordinator, r._id, {
      status: "APPROVED",
      replacementSlotId: replacement._id,
    }),
  ).rejects.toMatchObject({ code: "SLOT_FULL" });
  await M.SlotGroup.updateOne(
    { _id: replacement._id },
    {
      $set: {
        assignedCount: 0,
        day: "MONDAY",
        startTime: "08:00",
        endTime: "09:00",
      },
    },
  );
  await expect(
    changes.decide(f.users.coordinator, r._id, {
      status: "APPROVED",
      replacementSlotId: replacement._id,
    }),
  ).rejects.toMatchObject({ code: "SCHEDULE_CLASH" });
  expect((await M.SlotChangeRequest.findById(r._id)).status).toBe("PENDING");
});
test("40 moves any already-reserved seat transactionally on approval", async () => {
  await M.Schedule.updateOne(
    { _id: f.schedules.advising._id },
    { $set: { reservedSlots: [f.entries[1].lectureSlot2] } },
  );
  const r = await changes.create(f.users.advising, changeBody()),
    replacement = await newSlot();
  await changes.decide(f.users.coordinator, r._id, {
    status: "APPROVED",
    replacementSlotId: replacement._id,
  });
  expect((await M.SlotGroup.findById(replacement._id)).assignedCount).toBe(1);
  expect(
    (await M.SlotGroup.findById(f.entries[1].lectureSlot2)).assignedCount,
  ).toBe(0);
  expect(
    (await M.Schedule.findById(f.schedules.advising._id)).reservedSlots.map(
      String,
    ),
  ).toEqual([String(replacement._id)]);
});
