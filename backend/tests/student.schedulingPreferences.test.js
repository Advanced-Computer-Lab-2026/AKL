const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findById: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
  Course: { find: jest.fn() },
  SchedulingPreference: { exists: jest.fn(), updateOne: jest.fn(), findOne: jest.fn() },
}));

/** Chainable stand-in for a Mongoose query that resolves to `result`. */
const query = (result) => {
  const q = {
    select: () => q,
    sort: () => q,
    lean: () => Promise.resolve(result),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

const youssef = {
  _id: "64b0000000000000000000b2",
  fullName: "Youssef Ali",
  email: "youssef@student.guc.edu.eg",
  role: "STUDENT",
  isActive: true,
  studentProfile: { studentType: "ADVISING" },
};
const sara = {
  ...youssef,
  _id: "64b0000000000000000000b1",
  studentProfile: { studentType: "NORMAL" },
};
const advisor = { _id: "64b0000000000000000000a1", fullName: "Advisor", email: "a@guc.edu.eg", role: "ADVISOR", isActive: true };

const CURRENT_TERM = {
  _id: "t-current",
  academicYear: "2026-2027",
  season: "WINTER",
  advisingDeadline: new Date("2099-01-01"),
};
const PAST_DEADLINE_TERM = { ...CURRENT_TERM, advisingDeadline: new Date("2000-01-01") };

const math1 = { _id: "507f1f77bcf86cd799439011" };

let app;
let models;
let currentTerm;
let storedDoc;

beforeEach(() => {
  currentTerm = CURRENT_TERM;
  storedDoc = null;

  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });

  const users = [youssef, sara, advisor];
  models.User.findById.mockImplementation((id) =>
    query(users.find((u) => u._id === String(id)) ?? null),
  );
  models.AcademicTerm.findOne.mockImplementation(() => query(currentTerm));
  models.Course.find.mockImplementation((filter) =>
    query(filter._id.$in.includes(math1._id) ? [math1] : []),
  );
  models.SchedulingPreference.exists.mockImplementation(() => Promise.resolve(Boolean(storedDoc)));
  models.SchedulingPreference.updateOne.mockImplementation((filter, update) => {
    const items = update.$set.items;
    storedDoc = {
      items,
      note: update.$set.note !== undefined ? update.$set.note : (update.$unset ? undefined : storedDoc?.note),
      submittedAt: update.$set.submittedAt ?? storedDoc?.submittedAt ?? new Date("2026-09-01"),
      updatedAt: new Date("2026-09-02"),
    };
    return Promise.resolve({ acknowledged: true });
  });
  models.SchedulingPreference.findOne.mockImplementation(() => query(storedDoc));
});

const as = (who) =>
  request(app)
    .put("/api/students/me/scheduling-preferences")
    .set("Authorization", `Bearer ${jwt.sign({ sub: who._id, role: who.role }, process.env.JWT_SECRET)}`);

describe("PUT /api/students/me/scheduling-preferences: access", () => {
  test("rejects a request without a token with 401", async () => {
    const res = await request(app).put("/api/students/me/scheduling-preferences").send({ items: [] });
    expect(res.status).toBe(401);
  });

  test("a normal student gets 403", async () => {
    const res = await as(sara).send({ items: [] });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
    expect(models.SchedulingPreference.updateOne).not.toHaveBeenCalled();
  });

  test("an advisor cannot use the student-only route", async () => {
    const res = await as(advisor).send({ items: [] });
    expect(res.status).toBe(403);
  });
});

describe("PUT /api/students/me/scheduling-preferences: validation", () => {
  test("rejects an unknown field for a kind", async () => {
    const res = await as(youssef).send({
      items: [{ kind: "PREFERRED_DAY", priority: 1, day: "SUNDAY", startTime: "10:00" }],
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  test("rejects a time range where start is not before end", async () => {
    const res = await as(youssef).send({
      items: [{ kind: "AVOIDED_TIME_RANGE", priority: 1, startTime: "12:00", endTime: "10:00" }],
    });
    expect(res.status).toBe(400);
  });

  test("rejects duplicate priorities", async () => {
    const res = await as(youssef).send({
      items: [
        { kind: "PREFERRED_DAY", priority: 1, day: "SUNDAY" },
        { kind: "AVOIDED_DAY", priority: 1, day: "MONDAY" },
      ],
    });
    expect(res.status).toBe(400);
  });

  test("rejects more than 40 items", async () => {
    const items = Array.from({ length: 41 }, (_, i) => ({
      kind: "PREFERRED_DAY",
      priority: i + 1,
      day: "SUNDAY",
    }));
    const res = await as(youssef).send({ items });
    expect(res.status).toBe(400);
  });

  test("rejects a note over 1000 characters", async () => {
    const res = await as(youssef).send({ items: [], note: "x".repeat(1001) });
    expect(res.status).toBe(400);
  });

  test.each([
    ["starts before 8:00 AM", "07:45", "10:00"],
    ["ends after 6:00 PM", "16:00", "18:15"],
    ["is entirely outside the teaching day", "19:00", "21:00"],
  ])("rejects a time range that %s", async (_label, startTime, endTime) => {
    const res = await as(youssef).send({
      items: [{ kind: "PREFERRED_TIME_RANGE", priority: 1, startTime, endTime }],
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(models.SchedulingPreference.updateOne).not.toHaveBeenCalled();
  });

  test("accepts the 8:00 AM and 6:00 PM boundaries", async () => {
    const res = await as(youssef).send({
      items: [{ kind: "AVOIDED_TIME_RANGE", priority: 1, startTime: "08:00", endTime: "18:00" }],
    });

    expect(res.status).toBe(200);
  });
});

describe("PUT /api/students/me/scheduling-preferences: deadline", () => {
  test("403 when there is no current term", async () => {
    currentTerm = null;
    const res = await as(youssef).send({ items: [] });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("NO_CURRENT_TERM");
  });

  test("403 once the advising deadline has passed", async () => {
    currentTerm = PAST_DEADLINE_TERM;
    const res = await as(youssef).send({ items: [] });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("ADVISING_DEADLINE_PASSED");
    expect(models.SchedulingPreference.updateOne).not.toHaveBeenCalled();
  });
});

describe("PUT /api/students/me/scheduling-preferences: submit and update", () => {
  test("first submission sets submittedAt; returns the saved preferences", async () => {
    const res = await as(youssef).send({
      items: [
        { kind: "PREFERRED_DAY", priority: 2, day: "SUNDAY" },
        { kind: "DESIRED_DAY_OFF", priority: 1, day: "THURSDAY" },
      ],
      note: "mornings only please",
    });

    expect(res.status).toBe(200);
    expect(res.body.data.note).toBe("mornings only please");
    expect(res.body.data.items).toEqual([
      { kind: "PREFERRED_DAY", priority: 2, day: "SUNDAY" },
      { kind: "DESIRED_DAY_OFF", priority: 1, day: "THURSDAY" },
    ]);
    expect(res.body.data.submittedAt).toBeTruthy();
    expect(models.SchedulingPreference.updateOne).toHaveBeenCalledWith(
      { student: youssef._id, term: CURRENT_TERM._id },
      expect.objectContaining({ $set: expect.objectContaining({ submittedAt: expect.any(Date) }) }),
      { upsert: true, runValidators: true },
    );
  });

  test("a second submission replaces items and keeps the original submittedAt", async () => {
    await as(youssef).send({ items: [{ kind: "PREFERRED_DAY", priority: 1, day: "SUNDAY" }] });
    const firstSubmittedAt = storedDoc.submittedAt;

    const res = await as(youssef).send({
      items: [{ kind: "AVOIDED_DAY", priority: 1, day: "MONDAY" }],
    });

    expect(res.status).toBe(200);
    expect(res.body.data.items).toEqual([{ kind: "AVOIDED_DAY", priority: 1, day: "MONDAY" }]);
    expect(models.SchedulingPreference.updateOne.mock.calls[1][1].$set.submittedAt).toBeUndefined();
    expect(storedDoc.submittedAt).toBe(firstSubmittedAt);
  });

  test("omitting note clears a previously submitted one", async () => {
    await as(youssef).send({ items: [], note: "old note" });
    const res = await as(youssef).send({ items: [] });

    expect(res.status).toBe(200);
    expect(res.body.data.note).toBeNull();
  });

  test("a PREFERRED_GROUP item for an unknown course is rejected", async () => {
    const res = await as(youssef).send({
      items: [
        { kind: "PREFERRED_GROUP", priority: 1, course: "507f1f77bcf86cd799439099", slotType: "LECTURE", groupNumber: 1 },
      ],
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("COURSE_NOT_FOUND");
    expect(models.SchedulingPreference.updateOne).not.toHaveBeenCalled();
  });

  test("a PREFERRED_GROUP item for a real course is accepted", async () => {
    const res = await as(youssef).send({
      items: [
        { kind: "PREFERRED_GROUP", priority: 1, course: math1._id, slotType: "TUTORIAL", groupNumber: 3 },
      ],
    });

    expect(res.status).toBe(200);
    expect(res.body.data.items).toEqual([
      { kind: "PREFERRED_GROUP", priority: 1, course: math1._id, slotType: "TUTORIAL", groupNumber: 3 },
    ]);
  });

  test("an empty items array clears all preferences", async () => {
    await as(youssef).send({ items: [{ kind: "PREFERRED_DAY", priority: 1, day: "SUNDAY" }] });
    const res = await as(youssef).send({ items: [] });

    expect(res.status).toBe(200);
    expect(res.body.data.items).toEqual([]);
  });
});
