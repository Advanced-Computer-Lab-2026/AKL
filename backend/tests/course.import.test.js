const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findById: jest.fn() },
  Course: { find: jest.fn(), bulkWrite: jest.fn() },
}));

/** Chainable stand-in for a Mongoose query that resolves to `result`. */
const query = (result) => {
  const q = {
    select: () => q,
    lean: () => Promise.resolve(result),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

const user = (id, role, extra = {}) => ({ _id: id, fullName: "Test", email: `${id}@x.test`, role, isActive: true, ...extra });
const admin = user("64b0000000000000000000d1", "ADMINISTRATOR");
const coordinator = user("64b0000000000000000000c1", "COORDINATOR");
const advisor = user("64b0000000000000000000a1", "ADVISOR");
const student = user("64b0000000000000000000b2", "STUDENT", { studentProfile: { studentType: "ADVISING" } });

const HEADER = "code,name,lectureHours,courseType,majors,recommendedSemester,offeringSeasons,prerequisites";
const csv = (...rows) => [HEADER, ...rows].join("\n");

// Existing catalogue: MATH 103 for CS+DMET in semester 1; CSEN 102 for CS in semester 1.
const EXISTING = [
  { _id: "e-math103", code: "MATH 103", majors: ["CS", "DMET"], recommendedSemester: 1 },
  { _id: "e-csen102", code: "CSEN 102", majors: ["CS"], recommendedSemester: 1 },
];

let app;
let models;
let session;
let catalogue;

beforeEach(() => {
  catalogue = EXISTING;
  session = {
    withTransaction: jest.fn(async (fn) => fn()),
    endSession: jest.fn(async () => {}),
  };

  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
    jest.spyOn(require("mongoose"), "startSession").mockResolvedValue(session);
  });

  const users = [admin, coordinator, advisor, student];
  models.User.findById.mockImplementation((id) => query(users.find((u) => u._id === String(id)) ?? null));
  models.Course.find.mockImplementation((filter) =>
    query(catalogue.filter((course) => filter.code.$in.includes(course.code))),
  );
  models.Course.bulkWrite.mockResolvedValue({ ok: 1 });
});

const upload = (who, body, path = "/api/courses/import") =>
  request(app)
    .post(path)
    .set("Authorization", `Bearer ${jwt.sign({ sub: who._id, role: who.role }, process.env.JWT_SECRET)}`)
    .set("Content-Type", "text/csv")
    .send(body);

const rowErrorsOf = (res) => res.body.error.details.rowErrors;

describe("POST /api/courses/import: access", () => {
  test("rejects a request without a token with 401", async () => {
    const res = await request(app).post("/api/courses/import").set("Content-Type", "text/csv").send(csv());
    expect(res.status).toBe(401);
  });

  test.each([
    ["coordinator", coordinator],
    ["advisor", advisor],
    ["student", student],
  ])("a %s gets 403 and nothing is read or written", async (_label, who) => {
    const res = await upload(who, csv("CSEN 999,X,4,CORE,CS,5,WINTER,"));

    expect(res.status).toBe(403);
    expect(models.Course.find).not.toHaveBeenCalled();
    expect(models.Course.bulkWrite).not.toHaveBeenCalled();
  });
});

describe("POST /api/courses/import: file and columns", () => {
  test("an empty body is a 400", async () => {
    const res = await upload(admin, "");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("EMPTY_CSV");
  });

  test("a header with no rows is a 400", async () => {
    const res = await upload(admin, HEADER);
    expect(res.body.error.code).toBe("EMPTY_CSV");
  });

  test("a malformed CSV (unclosed quote) is a 400", async () => {
    const res = await upload(admin, csv('CSEN 999,"Broken,4,CORE,CS,5,WINTER,'));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_CSV");
  });

  test("missing required columns and unknown columns are reported together", async () => {
    const res = await upload(admin, "code,name,prerequisits\nCSEN 999,X,");

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("CSV_VALIDATION_FAILED");
    const messages = res.body.error.details.columnErrors.map((e) => e.message);
    expect(messages).toEqual(
      expect.arrayContaining([
        'Unknown column "prerequisits".',
        'Required column "courseType" is missing.',
        'Required column "majors" is missing.',
        'Required column "recommendedSemester" is missing.',
        'Required column "offeringSeasons" is missing.',
      ]),
    );
    expect(models.Course.bulkWrite).not.toHaveBeenCalled();
  });

  test("header names are case- and space-insensitive, with an Excel BOM", async () => {
    const body = "﻿Course Code,Course Name,Lecture Hours,Course Type,Major,Recommended Semester,Offering Season\nCSEN 999,X,4,core,cs,5,winter";
    const res = await upload(admin, body);

    expect(res.status).toBe(200);
    expect(res.body.data.created).toBe(1);
  });
});

describe("POST /api/courses/import: row-level validation", () => {
  test("every invalid value is reported with its row and column, and nothing is imported", async () => {
    const res = await upload(
      admin,
      csv(
        "CSEN 501,Databases,4,CORE,CS,5,WINTER,",          // row 2: valid
        ",No Code,abc,MANDATORY,CS;LAW,11,AUTUMN,",          // row 3: many errors
        "CSEN 502,,4,CORE,,5,,",                            // row 4: missing name, majors, seasons
        "CSEN 503,Self Ref,4,CORE,CS,5,WINTER,CSEN 503",    // row 5: own prerequisite
      ),
    );

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("CSV_VALIDATION_FAILED");
    const errors = rowErrorsOf(res);
    expect(errors.filter((e) => e.row === 2)).toEqual([]);
    expect(errors.filter((e) => e.row === 3).map((e) => e.column)).toEqual([
      "code", "lectureHours", "courseType", "majors", "recommendedSemester", "offeringSeasons",
    ]);
    expect(errors.filter((e) => e.row === 4).map((e) => e.column)).toEqual(["name", "majors", "offeringSeasons"]);
    expect(errors.find((e) => e.row === 5)).toMatchObject({
      column: "prerequisites",
      message: "A course cannot be its own prerequisite.",
    });
    expect(models.Course.bulkWrite).not.toHaveBeenCalled();
  });

  test("two rows for the same course (code, semester, shared major) are a duplicate", async () => {
    const res = await upload(
      admin,
      csv("CSEN 601,A,4,CORE,CS,6,WINTER,", "csen  601,B,4,CORE,CS;DMET,6,SPRING,"),
    );

    expect(res.status).toBe(400);
    expect(rowErrorsOf(res)).toEqual([
      expect.objectContaining({ row: 3, column: "code", message: expect.stringContaining("Duplicates row 2") }),
    ]);
  });

  test("the same code for a different semester is a different course, not a duplicate", async () => {
    const res = await upload(admin, csv("CSEN 601,A,4,CORE,CS,6,WINTER,", "CSEN 601,A,4,CORE,CS,7,WINTER,"));
    expect(res.status).toBe(200);
    expect(res.body.data.created).toBe(2);
  });

  test("a row matching two existing courses is rejected", async () => {
    catalogue = [
      { _id: "e1", code: "HUMA 101", majors: ["CS"], recommendedSemester: 2 },
      { _id: "e2", code: "HUMA 101", majors: ["DMET"], recommendedSemester: 2 },
    ];
    const res = await upload(admin, csv("HUMA 101,Humanities,2,HUMA,CS;DMET,2,WINTER,"));

    expect(res.status).toBe(400);
    expect(rowErrorsOf(res)[0].message).toMatch(/Matches 2 existing courses/);
  });

  test("more than 1000 rows is rejected", async () => {
    const rows = Array.from({ length: 1001 }, (_, i) => `C ${i},X,4,CORE,CS,5,WINTER,`);
    const res = await upload(admin, csv(...rows));
    expect(res.body.error.code).toBe("TOO_MANY_ROWS");
  });
});

describe("POST /api/courses/import: prerequisites", () => {
  test("resolve to existing courses and to courses created in the same file", async () => {
    const res = await upload(
      admin,
      csv(
        "CSEN 202,Programming II,4,CORE,CS,2,SPRING,CSEN 102;CSEN 201",
        "CSEN 201,Programming I+,4,CORE,CS,1,WINTER,",
      ),
    );

    expect(res.status).toBe(200);
    const [operations] = models.Course.bulkWrite.mock.calls[0];
    const csen201Id = operations[1].insertOne.document._id;
    expect(operations[0].insertOne.document.prerequisites.map(String)).toEqual(["e-csen102", String(csen201Id)]);
  });

  test("an unknown prerequisite, or one for another major, is an error", async () => {
    const res = await upload(
      admin,
      csv("DMET 301,Graphics,4,CORE,DMET,3,WINTER,NOPE 100", "DMET 302,Media,4,CORE,DMET,3,WINTER,CSEN 102"),
    );

    expect(res.status).toBe(400);
    expect(rowErrorsOf(res).map((e) => [e.row, e.column])).toEqual([
      [2, "prerequisites"],
      [3, "prerequisites"],
    ]);
  });

  test("an ambiguous prerequisite is resolved by the earlier semester, else rejected", async () => {
    catalogue = [
      { _id: "p-s1", code: "PHYS 101", majors: ["CS"], recommendedSemester: 1 },
      { _id: "p-s4", code: "PHYS 101", majors: ["CS"], recommendedSemester: 4 },
    ];
    const ok = await upload(admin, csv("PHYS 201,Physics II,4,CORE,CS,3,SPRING,PHYS 101"));
    expect(ok.status).toBe(200);
    expect(models.Course.bulkWrite.mock.calls[0][0][0].insertOne.document.prerequisites).toEqual(["p-s1"]);

    const ambiguous = await upload(admin, csv("PHYS 501,Physics V,4,CORE,CS,5,SPRING,PHYS 101"));
    expect(ambiguous.status).toBe(400);
    expect(rowErrorsOf(ambiguous)[0].message).toMatch(/ambiguous/);
  });
});

describe("POST /api/courses/import: writing", () => {
  test("creates new courses and updates existing ones in one transaction, with audit fields", async () => {
    const res = await upload(
      admin,
      csv(
        "MATH 103,Mathematics I (new name),6,CORE,CS;DMET,1,WINTER;SPRING,",
        "CSEN 999,New Course,3.5,elective,cs,9,summer|winter,MATH 103",
      ),
    );

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      dryRun: false,
      totalRows: 2,
      created: 1,
      updated: 1,
      courses: [
        { row: 2, courseId: "e-math103", courseCode: "MATH 103", action: "UPDATED" },
        { row: 3, courseCode: "CSEN 999", majors: ["CS"], recommendedSemester: 9, action: "CREATED" },
      ],
    });

    expect(models.Course.bulkWrite).toHaveBeenCalledTimes(1);
    const [operations, options] = models.Course.bulkWrite.mock.calls[0];
    expect(options).toEqual({ session, ordered: true });
    expect(operations[0]).toEqual({
      updateOne: {
        filter: { _id: "e-math103" },
        update: {
          $set: {
            code: "MATH 103",
            name: "Mathematics I (new name)",
            lectureHours: 6,
            tutorialHours: 0,
            labHours: 0,
            courseType: "CORE",
            faculty: "MET",
            majors: ["CS", "DMET"],
            recommendedSemester: 1,
            offeringSeasons: ["WINTER", "SPRING"],
            prerequisites: [],
            updatedBy: admin._id,
          },
        },
      },
    });
    expect(operations[1].insertOne.document).toMatchObject({
      code: "CSEN 999",
      lectureHours: 3.5,
      courseType: "ELECTIVE",
      offeringSeasons: ["WINTER", "SUMMER"],
      prerequisites: ["e-math103"],
      createdBy: admin._id,
    });
    expect(session.withTransaction).toHaveBeenCalledTimes(1);
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  test("a quoted name with a comma is read correctly", async () => {
    const res = await upload(admin, csv('CSEN 998,"Ethics, Law and Society",2,HUMA,CS,8,SPRING,'));

    expect(res.status).toBe(200);
    expect(models.Course.bulkWrite.mock.calls[0][0][0].insertOne.document.name).toBe("Ethics, Law and Society");
  });

  test("dryRun=true validates and reports the plan without writing", async () => {
    const res = await upload(admin, csv("CSEN 102,Intro,4,CORE,CS,1,WINTER,"), "/api/courses/import?dryRun=true");

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ dryRun: true, created: 0, updated: 1 });
    expect(models.Course.bulkWrite).not.toHaveBeenCalled();
  });

  test("a duplicate-key race during the write is a 409, and the session is closed", async () => {
    models.Course.bulkWrite.mockRejectedValue(Object.assign(new Error("E11000"), { code: 11000 }));
    const res = await upload(admin, csv("CSEN 997,X,4,CORE,CS,5,WINTER,"));

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("IMPORT_CONFLICT");
    expect(session.endSession).toHaveBeenCalled();
  });
});
