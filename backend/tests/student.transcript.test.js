const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findOne: jest.fn(), findById: jest.fn() },
  AcademicTerm: { find: jest.fn(), findOne: jest.fn() },
  Course: { find: jest.fn() },
  CourseEnrollment: { find: jest.fn() },
}));

/** Chainable stand-in for a Mongoose query that resolves to `result`. */
const query = (result) => {
  const q = {
    select: () => q,
    populate: () => q,
    sort: () => q,
    lean: () => Promise.resolve(result),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

const staffUser = (id, role) => ({ _id: id, fullName: "Staff", email: `${id}@guc.edu.eg`, role, isActive: true });
const advisor = staffUser("64b0000000000000000000a1", "ADVISOR");
const coordinator = staffUser("64b0000000000000000000c1", "COORDINATOR");
const admin = staffUser("64b0000000000000000000d1", "ADMINISTRATOR");

const student = (id, studentId, studentType) => ({
  _id: id,
  fullName: `Student ${studentId}`,
  email: `${studentId}@student.guc.edu.eg`,
  role: "STUDENT",
  isActive: true,
  studentProfile: { studentId, studentType, major: "CS", advisorHistory: [] },
});
const youssef = student("64b0000000000000000000b2", "55-4321", "ADVISING");
const laila = student("64b0000000000000000000b3", "55-1111", "ADVISING");
const sara = student("64b0000000000000000000b1", "58-12345", "NORMAL");

const TERMS = [
  { _id: "w25", academicYear: "2025-2026", season: "WINTER" },
  { _id: "s25", academicYear: "2025-2026", season: "SPRING" },
  { _id: "u25", academicYear: "2025-2026", season: "SUMMER" },
  { _id: "w24", academicYear: "2024-2025", season: "WINTER" },
  { _id: "w26", academicYear: "2026-2027", season: "WINTER" },
  { _id: "w27", academicYear: "2027-2028", season: "WINTER" },
];
const termById = (id) => TERMS.find((term) => term._id === id);

const math = { _id: "m1", code: "MATH 103", name: "Mathematics I" };
const cs = { _id: "cs1", code: "CSEN 102", name: "Intro to CS" };
const phys = { _id: "p1", code: "PHYS 101", name: "Physics I" };
const ds = { _id: "ds", code: "CSEN 301", name: "Data Structures" };

const result = (sitting, grade, gradePoints, passed) => ({
  sitting, grade, gradePoints, passed, recordedAt: new Date("2026-01-10"),
});

// Enrollments store the term id; the years list populates it.
const ENROLLMENTS = [
  { student: youssef._id, course: math, term: "w25", creditHours: 6, results: [
    result("REGULAR", "F", 5, false),
    result("FIRST_MAKEUP", "D", 3.7, false),
    result("SECOND_MAKEUP", "C", 2.7, true),
  ] },
  { student: youssef._id, course: cs, term: "w25", creditHours: 4, results: [result("REGULAR", "A", 1.0, true)] },
  { student: youssef._id, course: phys, term: "u25", creditHours: 4, results: [result("REGULAR", "B", 2.0, true)] },
  { student: youssef._id, course: null, term: "s25", creditHours: 2, results: [result("REGULAR", "A", 1.0, true)] },
  { student: youssef._id, course: ds, term: "w24", creditHours: 6, results: [result("REGULAR", "Bp", 1.7, true)] },
  { student: youssef._id, course: ds, term: "w26", creditHours: 6, results: [] }, // in progress
  // Only a deleted course in 2027-2028, so that year isn't listed.
  { student: youssef._id, course: null, term: "w27", creditHours: 4, results: [result("REGULAR", "A", 1.0, true)] },
];

let app;
let models;

beforeEach(() => {
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });

  const users = [advisor, coordinator, admin, youssef, laila, sara];
  models.User.findById.mockImplementation((id) => query(users.find((u) => u._id === String(id)) ?? null));
  models.User.findOne.mockImplementation((filter) =>
    query(
      users.find(
        (u) =>
          u._id === String(filter._id) &&
          u.role === filter.role &&
          u.studentProfile?.studentType === filter["studentProfile.studentType"],
      ) ?? null,
    ),
  );
  models.AcademicTerm.find.mockImplementation((filter) =>
    query(TERMS.filter((term) => term.academicYear === filter.academicYear)),
  );
  models.CourseEnrollment.find.mockImplementation((filter) => {
    let rows = ENROLLMENTS.filter((e) => e.student === String(filter.student));
    if (filter.term) {
      rows = rows.filter((e) => filter.term.$in.includes(e.term));
    } else {
      rows = rows.map((e) => ({ ...e, term: termById(e.term) })); // populated
    }
    return query(rows);
  });
});

const as = (who, path) =>
  request(app)
    .get(path)
    .set("Authorization", `Bearer ${jwt.sign({ sub: who._id, role: who.role }, process.env.JWT_SECRET)}`);

const YOUSSEF = { id: youssef._id, fullName: "Student 55-4321", studentId: "55-4321", major: "CS" };

describe("transcript: access", () => {
  test("rejects a request without a token with 401", async () => {
    expect((await request(app).get("/api/students/me/transcripts")).status).toBe(401);
  });

  test("a normal student gets 403 on their own transcript routes", async () => {
    expect((await as(sara, "/api/students/me/transcripts")).status).toBe(403);
    expect((await as(sara, "/api/students/me/transcripts/2025-2026")).status).toBe(403);
    expect(models.CourseEnrollment.find).not.toHaveBeenCalled();
  });

  test("an advising student cannot open another student's transcript", async () => {
    expect((await as(youssef, `/api/students/${laila._id}/transcripts`)).status).toBe(403);
    expect((await as(youssef, `/api/students/${laila._id}/transcripts/2025-2026`)).status).toBe(403);
    expect(models.User.findOne).not.toHaveBeenCalled();
  });

  test.each([
    ["advisor", advisor],
    ["coordinator", coordinator],
  ])("a %s can open any advising student's transcript", async (_label, who) => {
    const res = await as(who, `/api/students/${youssef._id}/transcripts/2025-2026`);

    expect(res.status).toBe(200);
    expect(res.body.data.student).toEqual(YOUSSEF);
  });

  test("an administrator is not allowed", async () => {
    expect((await as(admin, `/api/students/${youssef._id}/transcripts`)).status).toBe(403);
  });

  test("a normal student's transcript is a 404 for staff", async () => {
    const res = await as(coordinator, `/api/students/${sara._id}/transcripts`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("STUDENT_NOT_FOUND");
  });
});

describe("transcript: attended years", () => {
  test("lists each attended year once, oldest first (in-progress years included)", async () => {
    const res = await as(youssef, "/api/students/me/transcripts");

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      student: YOUSSEF,
      academicYears: ["2024-2025", "2025-2026", "2026-2027"],
    });
  });

  test("a student with no enrollments has no years", async () => {
    const res = await as(advisor, `/api/students/${laila._id}/transcripts`);

    expect(res.body.data.academicYears).toEqual([]);
  });
});

describe("transcript: one academic year", () => {
  test("groups results by season, then by sitting; makeups only where applicable", async () => {
    const res = await as(youssef, "/api/students/me/transcripts/2025-2026");

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      student: YOUSSEF,
      academicYear: "2025-2026",
      terms: [
        {
          season: "WINTER",
          sittings: [
            {
              sitting: "REGULAR",
              courses: [
                { courseId: "cs1", courseCode: "CSEN 102", name: "Intro to CS", creditHours: 4, grade: "A", gradePoints: 1.0, passed: true },
                { courseId: "m1", courseCode: "MATH 103", name: "Mathematics I", creditHours: 6, grade: "F", gradePoints: 5, passed: false },
              ],
            },
            {
              sitting: "FIRST_MAKEUP",
              courses: [{ courseId: "m1", courseCode: "MATH 103", name: "Mathematics I", creditHours: 6, grade: "D", gradePoints: 3.7, passed: false }],
            },
            {
              sitting: "SECOND_MAKEUP",
              courses: [{ courseId: "m1", courseCode: "MATH 103", name: "Mathematics I", creditHours: 6, grade: "C", gradePoints: 2.7, passed: true }],
            },
          ],
        },
        // SPRING is left out: its only enrollment points to a deleted course.
        {
          season: "SUMMER",
          sittings: [
            {
              sitting: "REGULAR",
              courses: [{ courseId: "p1", courseCode: "PHYS 101", name: "Physics I", creditHours: 4, grade: "B", gradePoints: 2.0, passed: true }],
            },
          ],
        },
      ],
    });
  });

  test("only reads enrollments from that year's terms", async () => {
    await as(youssef, "/api/students/me/transcripts/2025-2026");

    expect(models.CourseEnrollment.find).toHaveBeenCalledWith({
      student: youssef._id,
      term: { $in: ["w25", "s25", "u25"] },
    });
  });

  test("an attended year with no results yet has no terms", async () => {
    const res = await as(youssef, "/api/students/me/transcripts/2026-2027");

    expect(res.status).toBe(200);
    expect(res.body.data.terms).toEqual([]);
  });

  test("a year the student did not attend is a 404", async () => {
    const res = await as(advisor, `/api/students/${laila._id}/transcripts/2025-2026`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("TRANSCRIPT_NOT_FOUND");
  });

  test("a year with no terms at all is a 404", async () => {
    const res = await as(youssef, "/api/students/me/transcripts/2019-2020");

    expect(res.status).toBe(404);
    expect(models.CourseEnrollment.find).not.toHaveBeenCalled();
  });

  test("a malformed year is a 400", async () => {
    const res = await as(youssef, "/api/students/me/transcripts/2025");

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_ACADEMIC_YEAR");
  });
});

/** Collects a binary response body into a Buffer. */
const binary = (res, callback) => {
  const chunks = [];
  res.on("data", (chunk) => chunks.push(chunk));
  res.on("end", () => callback(null, Buffer.concat(chunks)));
};
const download = (who, path) => as(who, path).buffer(true).parse(binary);

describe("transcript PDF download", () => {
  test("an advising student downloads their own transcript as a PDF attachment", async () => {
    const res = await download(youssef, "/api/students/me/transcripts/2025-2026/pdf");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("application/pdf");
    expect(res.headers["content-disposition"]).toBe(
      'attachment; filename="transcript-55-4321-2025-2026.pdf"',
    );
    expect(res.body.subarray(0, 5).toString()).toBe("%PDF-");
    expect(res.body.toString("latin1")).toContain("Transcript 55-4321 2025-2026");
    expect(Number(res.headers["content-length"])).toBe(res.body.length);
  });

  test.each([
    ["advisor", advisor],
    ["coordinator", coordinator],
  ])("a %s can download any advising student's transcript", async (_label, who) => {
    const res = await download(who, `/api/students/${youssef._id}/transcripts/2025-2026/pdf`);

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("application/pdf");
  });

  test("an attended year with no results yet still downloads", async () => {
    const res = await download(youssef, "/api/students/me/transcripts/2026-2027/pdf");

    expect(res.status).toBe(200);
  });

  test("a normal student gets 403", async () => {
    const res = await as(sara, "/api/students/me/transcripts/2025-2026/pdf");

    expect(res.status).toBe(403);
    expect(models.CourseEnrollment.find).not.toHaveBeenCalled();
  });

  test("a student cannot download another student's transcript", async () => {
    const res = await as(youssef, `/api/students/${laila._id}/transcripts/2025-2026/pdf`);

    expect(res.status).toBe(403);
    expect(models.User.findOne).not.toHaveBeenCalled();
  });

  test("an administrator is not allowed", async () => {
    expect((await as(admin, `/api/students/${youssef._id}/transcripts/2025-2026/pdf`)).status).toBe(403);
  });

  test("errors stay JSON: unattended year is a 404, malformed year a 400", async () => {
    const missing = await as(advisor, `/api/students/${laila._id}/transcripts/2025-2026/pdf`);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("TRANSCRIPT_NOT_FOUND");

    const malformed = await as(youssef, "/api/students/me/transcripts/2025/pdf");
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe("INVALID_ACADEMIC_YEAR");
  });
});

describe("transcript PDF: grade labels", () => {
  const { formatGrade } = require("../src/services/transcriptPdf.service");

  test.each([["Ap", "A+"], ["Am", "A-"], ["B", "B"], ["Dm", "D-"], ["F", "F"]])(
    "%s prints as %s",
    (grade, label) => expect(formatGrade(grade)).toBe(label),
  );
});
