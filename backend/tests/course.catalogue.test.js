const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findById: jest.fn() },
  Course: {
    find: jest.fn(),
    findById: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    countDocuments: jest.fn(),
  },
}));

/** Chainable stand-in for a Mongoose query over `items`; skip/limit really slice. */
const query = (items) => {
  let skipped = 0;
  let limited = Infinity;
  const q = {
    select: () => q,
    sort: () => q,
    lean: () => q,
    skip: (n) => ((skipped = n), q),
    limit: (n) => ((limited = n), q),
    then: (resolve, reject) =>
      Promise.resolve(Array.isArray(items) ? items.slice(skipped, skipped + limited) : items).then(
        resolve,
        reject,
      ),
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

const id = (n) => `64b0000000000000000c${String(n).padStart(4, "0")}`;
const ALGO = id(1);
const DS = id(2);
const NEW_ID = id(99);

const makeCourse = (n, overrides = {}) => ({
  _id: id(n),
  code: `CSEN ${n}00`,
  name: `Course ${n}`,
  lectureHours: 6,
  courseType: "CORE",
  faculty: "MET",
  majors: ["CS"],
  recommendedSemester: n,
  offeringSeasons: ["WINTER"],
  prerequisites: [],
  isAvailable: true,
  set(values) {
    Object.assign(this, values);
  },
  save: jest.fn().mockResolvedValue(undefined),
  ...overrides,
});

const CREATE_BODY = {
  code: " csen 301 ",
  name: "Operating Systems",
  lectureHours: 6,
  courseType: "CORE",
  majors: ["CS", "CS", "DMET"],
  recommendedSemester: 5,
  offeringSeasons: ["WINTER", "SPRING"],
  prerequisites: [ALGO],
};

/** Just enough of Mongo's filter language for the filters this service builds. */
const matches = (course, filter) =>
  Object.entries(filter).every(([key, expected]) => {
    if (key === "$or") return expected.some((part) => matches(course, part));
    const value = course[key];
    if (expected instanceof RegExp) return expected.test(value);
    if (expected?.$in) return expected.$in.map(String).includes(String(value));
    if (Array.isArray(value)) return value.map(String).includes(String(expected));
    return value === expected;
  });

let app, models, db;

beforeEach(() => {
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });
  const byOid = Object.fromEntries(Object.values(users).map((u) => [oid(u), u]));
  models.User.findById.mockImplementation((userId) => query(byOid[String(userId)] ?? null));

  db = [makeCourse(1), makeCourse(2, { prerequisites: [ALGO] })];
  models.Course.find.mockImplementation((filter) => query(db.filter((c) => matches(c, filter))));
  models.Course.findOne.mockImplementation((filter) =>
    query(db.find((c) => matches(c, filter)) ?? null),
  );
  models.Course.countDocuments.mockImplementation(
    async (filter) => db.filter((c) => matches(c, filter)).length,
  );
  models.Course.findById.mockImplementation(
    async (courseId) => db.find((c) => c._id === courseId) ?? null,
  );
  models.Course.create.mockImplementation(async (doc) => ({
    _id: NEW_ID,
    isAvailable: true,
    ...doc,
  }));
});

const asAdmin = (method, path = "") =>
  request(app)[method](`/api/courses${path}`).set(bearer(users.admin));

describe("access", () => {
  test("rejects a request without a token", async () => {
    expect((await request(app).get("/api/courses")).status).toBe(401);
  });

  test.each(["coordinator", "advisor", "student"])(
    "forbids a %s on every endpoint",
    async (role) => {
      const as = (method, path = "") =>
        request(app)[method](`/api/courses${path}`).set(bearer(users[role]));

      expect((await as("get")).status).toBe(403);
      expect((await as("post").send(CREATE_BODY)).status).toBe(403);
      expect((await as("get", `/${ALGO}`)).status).toBe(403);
      expect((await as("patch", `/${ALGO}`).send({ name: "X" })).status).toBe(403);
      expect((await as("delete", `/${ALGO}`)).status).toBe(403);
    },
  );
});

describe("POST /api/courses", () => {
  test("creates a course, normalising the code and removing duplicate majors", async () => {
    const res = await asAdmin("post").send(CREATE_BODY);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      id: NEW_ID,
      code: "CSEN 301",
      majors: ["CS", "DMET"],
      offeringSeasons: ["WINTER", "SPRING"],
      prerequisites: [{ id: ALGO, code: "CSEN 100", name: "Course 1" }],
      isAvailable: true,
    });
    const stored = models.Course.create.mock.calls[0][0];
    expect(stored.createdBy).toBe(users.admin._id);
    expect(stored.prerequisites).toEqual([ALGO]);
  });

  test("defaults prerequisites to none", async () => {
    const { prerequisites, ...body } = CREATE_BODY;
    const res = await asAdmin("post").send(body);

    expect(res.status).toBe(201);
    expect(res.body.data.prerequisites).toEqual([]);
  });

  test.each([
    ["a missing name", { name: "" }, "name"],
    ["a negative credit-hours value", { lectureHours: -1 }, "lectureHours"],
    ["an unknown course type", { courseType: "OPTIONAL" }, "courseType"],
    ["no majors", { majors: [] }, "majors"],
    ["an unknown major", { majors: ["BIO"] }, "majors"],
    ["a semester above 10", { recommendedSemester: 11 }, "recommendedSemester"],
    ["a text semester", { recommendedSemester: "five" }, "recommendedSemester"],
    ["no offering seasons", { offeringSeasons: [] }, "offeringSeasons"],
    ["a malformed prerequisite id", { prerequisites: ["abc"] }, "prerequisites"],
  ])("rejects %s with a field error", async (_name, override, field) => {
    const res = await asAdmin("post").send({ ...CREATE_BODY, ...override });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.details.fieldErrors[field]).toBeDefined();
    expect(models.Course.create).not.toHaveBeenCalled();
  });

  test("rejects a course that shares a major, code and semester with an existing one", async () => {
    db = [makeCourse(1, { code: "CSEN 301", recommendedSemester: 5, majors: ["DMET"] })];

    const res = await asAdmin("post").send({ ...CREATE_BODY, prerequisites: [] });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("COURSE_ALREADY_EXISTS");
  });

  test("allows the same code in another semester or for a different major", async () => {
    db = [
      makeCourse(1, { code: "CSEN 301", recommendedSemester: 6, majors: ["CS"] }),
      makeCourse(2, { code: "CSEN 301", recommendedSemester: 5, majors: ["BIO"] }),
    ];

    const res = await asAdmin("post").send({ ...CREATE_BODY, prerequisites: [] });

    expect(res.status).toBe(201);
  });

  test("tells the admin to restore a deleted course instead", async () => {
    db = [
      makeCourse(1, {
        code: "CSEN 301",
        recommendedSemester: 5,
        majors: ["CS"],
        isAvailable: false,
      }),
    ];

    const res = await asAdmin("post").send({ ...CREATE_BODY, prerequisites: [] });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("COURSE_DELETED_EXISTS");
    expect(res.body.error.details.courseId).toBe(ALGO);
  });

  test.each([
    ["does not exist", () => [id(50)], "don't exist"],
    ["was deleted", () => ((db[0].isAvailable = false), [ALGO]), "was deleted"],
    ["shares no major", () => ((db[0].majors = ["DMET"]), [ALGO]), "doesn't share a major"],
  ])("rejects a prerequisite that %s", async (_name, setup, message) => {
    const prerequisites = setup();
    const body = { ...CREATE_BODY, majors: ["CS"], prerequisites };

    const res = await asAdmin("post").send(body);

    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.prerequisites[0]).toContain(message);
  });

  test("maps a duplicate-key race to a 409", async () => {
    models.Course.create.mockRejectedValue({ code: 11000 });

    const res = await asAdmin("post").send({ ...CREATE_BODY, prerequisites: [] });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("COURSE_ALREADY_EXISTS");
  });
});

describe("GET /api/courses", () => {
  beforeEach(() => {
    db = [
      makeCourse(1, { code: "MATH 101", name: "Calculus", courseType: "HUMA" }),
      makeCourse(2, { majors: ["DMET"], offeringSeasons: ["SPRING"] }),
      makeCourse(3, { courseType: "ELECTIVE" }),
      makeCourse(4, { isAvailable: false }),
    ];
  });

  test("lists available courses by default with pagination meta", async () => {
    const res = await asAdmin("get");

    expect(res.status).toBe(200);
    expect(res.body.data.map((course) => course.code)).toEqual([
      "MATH 101",
      "CSEN 200",
      "CSEN 300",
    ]);
    expect(res.body.meta).toEqual({ page: 1, limit: 20, total: 3 });
  });

  test.each([
    ["availability=DELETED", ["CSEN 400"]],
    ["availability=ALL", ["MATH 101", "CSEN 200", "CSEN 300", "CSEN 400"]],
    ["major=DMET", ["CSEN 200"]],
    ["season=SPRING", ["CSEN 200"]],
    ["semester=3", ["CSEN 300"]],
    ["courseType=ELECTIVE", ["CSEN 300"]],
    ["search=calc", ["MATH 101"]],
    ["search=csen%202", ["CSEN 200"]],
  ])("filters by %s", async (queryString, codes) => {
    const res = await asAdmin("get", `?${queryString}`);

    expect(res.status).toBe(200);
    expect(res.body.data.map((course) => course.code)).toEqual(codes);
    expect(res.body.meta.total).toBe(codes.length);
  });

  test("treats regex characters in the search text literally", async () => {
    const res = await asAdmin("get", "?search=.*");

    expect(res.body.data).toEqual([]);
  });

  test("paginates", async () => {
    const res = await asAdmin("get", "?page=2&limit=2");

    expect(res.body.data.map((course) => course.code)).toEqual(["CSEN 300"]);
    expect(res.body.meta).toEqual({ page: 2, limit: 2, total: 3 });
  });

  test("falls back to the default page size for a bad limit and caps a large one", async () => {
    expect((await asAdmin("get", "?limit=abc&page=-4")).body.meta).toMatchObject({
      page: 1,
      limit: 20,
    });
    expect((await asAdmin("get", "?limit=5000")).body.meta.limit).toBe(100);
  });

  test("rejects an unknown filter value", async () => {
    const res = await asAdmin("get", "?major=BIO");

    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.major).toBeDefined();
  });
});

describe("GET /api/courses/:courseId", () => {
  test("returns a course with its prerequisites resolved", async () => {
    const res = await asAdmin("get", `/${DS}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: DS,
      code: "CSEN 200",
      prerequisites: [{ id: ALGO, code: "CSEN 100", name: "Course 1" }],
    });
  });

  test("rejects a malformed id", async () => {
    const res = await asAdmin("get", "/nope");

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_COURSE_ID");
  });

  test("404s an unknown course", async () => {
    const res = await asAdmin("get", `/${id(50)}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("COURSE_NOT_FOUND");
  });
});

describe("PATCH /api/courses/:courseId", () => {
  test("updates fields and records who changed it", async () => {
    const res = await asAdmin("patch", `/${DS}`).send({ name: "Data Structures", lectureHours: 4 });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ name: "Data Structures", lectureHours: 4, code: "CSEN 200" });
    expect(db[1].updatedBy).toBe(users.admin._id);
    expect(db[1].save).toHaveBeenCalled();
  });

  test("rejects an empty update", async () => {
    const res = await asAdmin("patch", `/${DS}`).send({});

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  test("rejects a rename that collides with another course", async () => {
    db.push(makeCourse(3, { code: "CSEN 300", recommendedSemester: 2, majors: ["CS"] }));

    const res = await asAdmin("patch", `/${DS}`).send({ code: "csen 300" });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("COURSE_ALREADY_EXISTS");
  });

  test("keeps its own key when only other fields change", async () => {
    const res = await asAdmin("patch", `/${DS}`).send({ code: "CSEN 200", name: "Renamed" });

    expect(res.status).toBe(200);
  });

  test("rejects the course as its own prerequisite", async () => {
    const res = await asAdmin("patch", `/${DS}`).send({ prerequisites: [DS] });

    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.prerequisites[0]).toContain("its own");
  });

  test("rejects a prerequisite loop", async () => {
    // CSEN 200 needs CSEN 100; making CSEN 100 need CSEN 200 closes the loop.
    const res = await asAdmin("patch", `/${ALGO}`).send({ prerequisites: [DS] });

    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.prerequisites[0]).toContain("depend on itself");
  });

  test("renaming is not blocked by an old prerequisite that was later deleted", async () => {
    db[0].isAvailable = false;

    const res = await asAdmin("patch", `/${DS}`).send({ name: "Renamed" });

    expect(res.status).toBe(200);
  });

  test("restores a deleted course", async () => {
    db[0].isAvailable = false;

    const res = await asAdmin("patch", `/${ALGO}`).send({ isAvailable: true });

    expect(res.status).toBe(200);
    expect(res.body.data.isAvailable).toBe(true);
  });

  test("404s an unknown course", async () => {
    const res = await asAdmin("patch", `/${id(50)}`).send({ name: "X" });

    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/courses/:courseId", () => {
  test("soft-deletes a course nothing depends on", async () => {
    const res = await asAdmin("delete", `/${DS}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: DS, isAvailable: false });
    expect(db[1].updatedBy).toBe(users.admin._id);
    expect(db[1].save).toHaveBeenCalled();
  });

  test("blocks deleting a prerequisite of an available course", async () => {
    const res = await asAdmin("delete", `/${ALGO}`);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("COURSE_IN_USE");
    expect(res.body.error.message).toContain("CSEN 200");
    expect(db[0].save).not.toHaveBeenCalled();
  });

  test("allows deleting it once the dependent course is itself deleted", async () => {
    db[1].isAvailable = false;

    const res = await asAdmin("delete", `/${ALGO}`);

    expect(res.status).toBe(200);
  });

  test("is a no-op for a course that is already deleted", async () => {
    db[1].isAvailable = false;

    const res = await asAdmin("delete", `/${DS}`);

    expect(res.status).toBe(200);
    expect(db[1].save).not.toHaveBeenCalled();
  });

  test("404s an unknown course and rejects a malformed id", async () => {
    expect((await asAdmin("delete", `/${id(50)}`)).status).toBe(404);
    expect((await asAdmin("delete", "/nope")).status).toBe(400);
  });
});

describe("route order", () => {
  test("POST /api/courses/import is still the importer, not a :courseId route", async () => {
    const res = await asAdmin("post", "/import").set("Content-Type", "text/csv").send("");

    expect(res.body.error.code).toBe("EMPTY_CSV");
  });
});

 test("partial updates leave omitted hour components untouched", () => {
 const {updateCourseSchema}=require('../src/validators/course.validator');
 expect(updateCourseSchema.parse({name:'Renamed'})).toEqual({name:'Renamed'});
 expect(updateCourseSchema.safeParse({}).success).toBe(false);
 });
