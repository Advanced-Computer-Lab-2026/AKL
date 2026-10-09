const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findById: jest.fn() },
  AcademicTerm: {
    find: jest.fn(),
    findById: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
  },
}));

/** Chainable stand-in for a Mongoose query that resolves to `result`. */
const query = (result) => {
  const q = {
    select: () => q,
    sort: () => q,
    lean: () => q,
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

const users = {
  admin: { _id: "ad", role: "ADMINISTRATOR", isActive: true },
  coordinator: { _id: "c1", role: "COORDINATOR", isActive: true },
  advisor: { _id: "a1", role: "ADVISOR", isActive: true },
  student: { _id: "5e", role: "STUDENT", isActive: true },
};
const oid = (user) => "64b0000000000000000000" + user._id;
const bearer = (user) => ({
  Authorization: `Bearer ${jwt.sign({ sub: oid(user), role: user.role }, process.env.JWT_SECRET)}`,
});

const TERM_ID = "64b00000000000000000aaaa";
const TERM_BODY = {
  academicYear: "2026-2027",
  season: "WINTER",
  termStart: "2026-09-01",
  teachingStart: "2026-09-20",
  teachingEnd: "2027-01-10",
  termEnd: "2027-01-31",
  advisingDeadline: "2026-10-15",
  swapDeadline: "2026-10-31",
};

/** A stored term document with the instance methods the service uses. */
const storedTerm = () => ({
  _id: TERM_ID,
  academicYear: "2026-2027",
  season: "WINTER",
  termStart: new Date("2026-09-01T00:00:00.000Z"),
  teachingStart: new Date("2026-09-20T00:00:00.000Z"),
  teachingEnd: new Date("2027-01-10T23:59:59.999Z"),
  termEnd: new Date("2027-01-31T23:59:59.999Z"),
  advisingDeadline: new Date("2026-10-15T23:59:59.999Z"),
  swapDeadline: new Date("2026-10-31T23:59:59.999Z"),
  set(values) {
    Object.assign(this, values);
  },
  save: jest.fn().mockResolvedValue(undefined),
});

let app, models;

beforeEach(() => {
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });
  const byOid = Object.fromEntries(Object.values(users).map((u) => [oid(u), u]));
  models.User.findById.mockImplementation((id) => query(byOid[String(id)] ?? null));
  models.AcademicTerm.findOne.mockReturnValue(query(null));
  models.AcademicTerm.find.mockReturnValue(query([]));
  models.AcademicTerm.findById.mockResolvedValue(null);
  models.AcademicTerm.create.mockImplementation(async (doc) => ({
    _id: TERM_ID,
    ...doc,
  }));
});

const asAdmin = (method, path) =>
  request(app)[method](`/api/academic-terms${path}`).set(bearer(users.admin));

describe("access", () => {
  test("rejects a request without a token", async () => {
    const res = await request(app).get("/api/academic-terms");
    expect(res.status).toBe(401);
  });

  test.each(["coordinator", "advisor", "student"])(
    "forbids a %s on every endpoint",
    async (role) => {
      const as = (method, path) =>
        request(app)[method](`/api/academic-terms${path}`).set(bearer(users[role]));

      expect((await as("get", "")).status).toBe(403);
      expect((await as("post", "").send(TERM_BODY)).status).toBe(403);
      expect((await as("get", `/${TERM_ID}`)).status).toBe(403);
      expect(
        (await as("patch", `/${TERM_ID}`).send({ swapDeadline: "2026-10-31" })).status,
      ).toBe(403);
    },
  );
});

describe("POST /api/academic-terms", () => {
  test("creates a term, storing end dates at end of day and returning plain dates", async () => {
    const res = await asAdmin("post", "").send(TERM_BODY);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      id: TERM_ID,
      academicYear: "2026-2027",
      season: "WINTER",
      termStart: "2026-09-01",
      termEnd: "2027-01-31",
      advisingDeadline: "2026-10-15",
      swapDeadline: "2026-10-31",
    });
    expect(["UPCOMING", "CURRENT", "PAST"]).toContain(res.body.data.status);

    const stored = models.AcademicTerm.create.mock.calls[0][0];
    expect(stored.createdBy).toBe(users.admin._id);
    expect(stored.termStart.toISOString()).toBe("2026-09-01T00:00:00.000Z");
    expect(stored.advisingDeadline.toISOString()).toBe("2026-10-15T23:59:59.999Z");
    expect(stored.termEnd.toISOString()).toBe("2027-01-31T23:59:59.999Z");
  });

  test.each([
    ["a slash year", { academicYear: "2026/2027" }, "academicYear"],
    ["non-consecutive years", { academicYear: "2026-2028" }, "academicYear"],
    ["an unknown season", { season: "AUTUMN" }, "season"],
    ["an impossible date", { termStart: "2026-02-31" }, "termStart"],
    ["a non ISO date", { swapDeadline: "31/10/2026" }, "swapDeadline"],
  ])("rejects %s with a field error", async (_name, override, field) => {
    const res = await asAdmin("post", "").send({ ...TERM_BODY, ...override });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.details.fieldErrors[field]).toBeDefined();
    expect(models.AcademicTerm.create).not.toHaveBeenCalled();
  });

  test("rejects a body with missing fields", async () => {
    const res = await asAdmin("post", "").send({ academicYear: "2026-2027" });

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.details.fieldErrors)).toEqual(
      expect.arrayContaining(["season", "termStart", "termEnd", "swapDeadline"]),
    );
  });

  test("rejects dates in the wrong order, naming the field to fix", async () => {
    const res = await asAdmin("post", "").send({
      ...TERM_BODY,
      teachingEnd: "2027-02-15",
      advisingDeadline: "2028-01-01",
    });

    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.teachingEnd).toBeDefined();
    expect(res.body.error.details.fieldErrors.advisingDeadline).toBeDefined();
    expect(models.AcademicTerm.create).not.toHaveBeenCalled();
  });

  test("returns 409 TERM_ALREADY_EXISTS for the same year and season", async () => {
    models.AcademicTerm.findOne.mockImplementation((filter) =>
      query(filter.academicYear ? { _id: "other" } : null),
    );

    const res = await asAdmin("post", "").send(TERM_BODY);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("TERM_ALREADY_EXISTS");
  });

  test("returns 409 TERM_OVERLAP and names the term it overlaps", async () => {
    models.AcademicTerm.findOne.mockImplementation((filter) =>
      query(filter.academicYear ? null : { academicYear: "2025-2026", season: "SUMMER" }),
    );

    const res = await asAdmin("post", "").send(TERM_BODY);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("TERM_OVERLAP");
    expect(res.body.error.message).toContain("2025-2026 summer");
  });

  test("looks for overlap using the whole term range", async () => {
    await asAdmin("post", "").send(TERM_BODY);

    const overlapFilter = models.AcademicTerm.findOne.mock.calls
      .map(([filter]) => filter)
      .find((filter) => filter.termStart);
    expect(overlapFilter.termStart.$lte.toISOString()).toBe("2027-01-31T23:59:59.999Z");
    expect(overlapFilter.termEnd.$gte.toISOString()).toBe("2026-09-01T00:00:00.000Z");
  });

  test("maps a duplicate-key race from the database to TERM_ALREADY_EXISTS", async () => {
    models.AcademicTerm.create.mockRejectedValue({ code: 11000 });

    const res = await asAdmin("post", "").send(TERM_BODY);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("TERM_ALREADY_EXISTS");
  });
});

describe("GET /api/academic-terms", () => {
  test("lists terms as plain-date DTOs", async () => {
    models.AcademicTerm.find.mockReturnValue(query([storedTerm()]));

    const res = await asAdmin("get", "");

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({
      id: TERM_ID,
      academicYear: "2026-2027",
      swapDeadline: "2026-10-31",
    });
  });

  test("returns an empty list when there are no terms", async () => {
    const res = await asAdmin("get", "");

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });
});

describe("GET /api/academic-terms/:termId", () => {
  test("returns the term", async () => {
    models.AcademicTerm.findById.mockResolvedValue(storedTerm());

    const res = await asAdmin("get", `/${TERM_ID}`);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(TERM_ID);
  });

  test("returns 404 TERM_NOT_FOUND for an unknown id", async () => {
    const res = await asAdmin("get", `/${TERM_ID}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("TERM_NOT_FOUND");
  });

  test("returns 400 INVALID_TERM_ID for a malformed id", async () => {
    const res = await asAdmin("get", "/not-an-id");

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_TERM_ID");
  });
});

describe("PATCH /api/academic-terms/:termId", () => {
  test("updates the given dates, records updatedBy and returns the term", async () => {
    const term = storedTerm();
    models.AcademicTerm.findById.mockResolvedValue(term);

    const res = await asAdmin("patch", `/${TERM_ID}`).send({
      advisingDeadline: "2026-10-20",
      swapDeadline: "2026-11-05",
    });

    expect(res.status).toBe(200);
    expect(term.save).toHaveBeenCalled();
    expect(term.updatedBy).toBe(users.admin._id);
    expect(res.body.data).toMatchObject({
      advisingDeadline: "2026-10-20",
      swapDeadline: "2026-11-05",
      termStart: "2026-09-01",
    });
    expect(term.advisingDeadline.toISOString()).toBe("2026-10-20T23:59:59.999Z");
  });

  test.each([
    ["academicYear", "2027-2028"],
    ["season", "SPRING"],
  ])("rejects changing %s", async (field, value) => {
    const res = await asAdmin("patch", `/${TERM_ID}`).send({ [field]: value });

    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors[field][0]).toContain(
      "can't be changed after the term is created",
    );
  });

  test("rejects an empty body with a readable message", async () => {
    const res = await asAdmin("patch", `/${TERM_ID}`).send({});

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe("Provide at least one date to update");
  });

  test("checks the order against the dates that stay unchanged", async () => {
    models.AcademicTerm.findById.mockResolvedValue(storedTerm());

    const res = await asAdmin("patch", `/${TERM_ID}`).send({ termEnd: "2026-12-01" });

    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.teachingEnd).toBeDefined();
  });

  test("excludes the term itself when checking for overlap", async () => {
    models.AcademicTerm.findById.mockResolvedValue(storedTerm());

    await asAdmin("patch", `/${TERM_ID}`).send({ termEnd: "2027-02-10" });

    const [filter] = models.AcademicTerm.findOne.mock.calls[0];
    expect(filter._id).toEqual({ $ne: TERM_ID });
  });

  test("returns 409 TERM_OVERLAP when the new dates run into another term", async () => {
    models.AcademicTerm.findById.mockResolvedValue(storedTerm());
    models.AcademicTerm.findOne.mockReturnValue(
      query({ academicYear: "2026-2027", season: "SPRING" }),
    );

    const res = await asAdmin("patch", `/${TERM_ID}`).send({ termEnd: "2027-03-01" });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("TERM_OVERLAP");
  });

  test("returns 404 TERM_NOT_FOUND for an unknown term", async () => {
    const res = await asAdmin("patch", `/${TERM_ID}`).send({
      swapDeadline: "2026-11-05",
    });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("TERM_NOT_FOUND");
  });

  test("returns 400 INVALID_TERM_ID for a malformed id", async () => {
    const res = await asAdmin("patch", "/nope").send({ swapDeadline: "2026-11-05" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_TERM_ID");
  });
});
