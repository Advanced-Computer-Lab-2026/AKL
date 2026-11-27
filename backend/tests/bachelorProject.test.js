const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => {
  const actual = jest.requireActual("../src/models");
  return { ...actual, User: { findOne: jest.fn(), findById: jest.fn() } };
});
jest.mock("../src/services/bachelorProject.service", () => ({
  getBachelorProject: jest.fn().mockResolvedValue({ project: null }),
  setBachelorProject: jest.fn().mockResolvedValue({ project: { season: "WINTER" } }),
  removeBachelorProject: jest.fn().mockResolvedValue({ project: null }),
}));

const {
  bachelorCourseIssues,
  isHumanitiesCourse,
  projectAcademicYear,
  projectInTerm,
  projectTiming,
} = require("../src/utils/bachelorProject");
const { setBachelorProjectSchema } = require("../src/validators/bachelorProject.validator");
const { allowanceWithProject, hasBachelorProject } = require("../src/services/extraHoursRules.service");

const course = (code, name, courseType = "CORE") => ({ code, name, courseType });
const core = (n) => Array.from({ length: n }, (_, i) => course(`CSEN ${700 + i}`, `Core ${i}`));
const huma = [
  course("DE 707", "German 5"),
  course("CSEN 7152", "Seminar"),
  course("MNGT 601", "Introduction to Management"),
  course("HUMA 1001", "Project Management", "HUMA"),
];

describe("which courses are humanities (Req 60)", () => {
  test.each([
    ["a German course", course("DE 101", "German 1"), true],
    ["Seminar, whichever its code", course("DMET 8491", "Seminar"), true],
    ["Introduction to Management", course("MNGT 601", "Introduction to Management"), true],
    ["Project Management", course("HUMA 1001", "Project Management"), true],
    ["anything the catalogue marks HUMA", course("HUMA 1", "Ethics", "HUMA"), true],
    ["a core course", course("CSEN 301", "Data Bases I"), false],
    ["an elective", course("CSEN 9001", "Elective I", "ELECTIVE"), false],
    ["a code that only starts with DE", course("DEXX 1", "Design Studio"), false],
  ])("%s is %p", (_label, c, expected) => {
    expect(isHumanitiesCourse(c)).toBe(expected);
  });
});

describe("the courses taken with the project: at most two core and two humanities", () => {
  test("two core and two humanities are fine, and so is less", () => {
    expect(bachelorCourseIssues([...core(2), huma[1], huma[3]])).toEqual([]);
    expect(bachelorCourseIssues([...core(1), huma[0]])).toEqual([]);
    expect(bachelorCourseIssues([])).toEqual([]);
  });

  test("a third core course is flagged and names the courses", () => {
    const [issue, ...rest] = bachelorCourseIssues(core(3));
    expect(rest).toEqual([]);
    expect(issue.code).toBe("BACHELOR_TOO_MANY_CORE");
    expect(issue.message).toMatch(/at most 2 core courses; this schedule has 3 \(CSEN 700, CSEN 701, CSEN 702\)/);
  });

  test("a third humanities course is flagged", () => {
    const issues = bachelorCourseIssues(huma.slice(0, 3));
    expect(issues.map((i) => i.code)).toEqual(["BACHELOR_TOO_MANY_HUMANITIES"]);
  });

  test("both limits can be broken at once, so five courses never pass", () => {
    const issues = bachelorCourseIssues([...core(3), ...huma.slice(0, 3)]);
    expect(issues.map((i) => i.code)).toEqual(["BACHELOR_TOO_MANY_CORE", "BACHELOR_TOO_MANY_HUMANITIES"]);
    expect(bachelorCourseIssues([...core(2), ...huma.slice(0, 3)])).toHaveLength(1);
  });
});

const term = (season, academicYear = "2026-2027") => ({ season, academicYear });
const withProject = (season, academicYear) => ({ studentProfile: { bachelorProject: term(season, academicYear) } });

describe("which term the project is taken in", () => {
  test.each([
    ["WINTER", term("WINTER"), "2026-2027"],
    ["SPRING", term("WINTER"), "2026-2027"],
    ["SPRING", term("SPRING"), "2026-2027"],
    ["WINTER", term("SPRING"), "2027-2028"],
    ["WINTER", term("SUMMER"), "2027-2028"],
    ["SPRING", term("SUMMER"), "2027-2028"],
  ])("the next %s counted from %o is in %s", (season, current, academicYear) => {
    expect(projectAcademicYear(season, current)).toBe(academicYear);
  });

  test.each([
    [term("WINTER"), term("WINTER"), "THIS_TERM"],
    [term("SPRING"), term("WINTER"), "UPCOMING"],
    [term("WINTER", "2027-2028"), term("SPRING"), "UPCOMING"],
    [term("WINTER"), term("SPRING"), "PAST"],
    [term("SPRING", "2025-2026"), term("WINTER"), "PAST"],
  ])("%o seen from %o is %s", (project, current, timing) => {
    expect(projectTiming(project, current)).toBe(timing);
  });

  test("it counts only in its own term: same season and same academic year", () => {
    const student = withProject("SPRING", "2026-2027");
    expect(projectInTerm(student, term("SPRING"))).toMatchObject({ season: "SPRING" });
    expect(projectInTerm(student, term("WINTER"))).toBeNull();
    expect(projectInTerm(student, term("SPRING", "2027-2028"))).toBeNull();
    expect(projectInTerm({ studentProfile: {} }, term("SPRING"))).toBeNull();
  });
});

describe("the allowance with a bachelor project", () => {
  test("the project uses the whole allowance in its term only", () => {
    const student = withProject("WINTER", "2026-2027");
    expect(hasBachelorProject(student, term("WINTER"))).toBe(true);
    expect(hasBachelorProject(student, term("SPRING"))).toBe(false);
    expect(allowanceWithProject(28, student, term("WINTER"))).toBe(0);
    expect(allowanceWithProject(28, student, term("SPRING"))).toBe(28);
    expect(allowanceWithProject(28, { studentProfile: {} }, term("WINTER"))).toBe(28);
    // No allowance (semesters 1-2) stays undefined.
    expect(allowanceWithProject(null, student, term("WINTER"))).toBeNull();
  });
});

describe("the season body", () => {
  test("Winter and Spring only", () => {
    expect(setBachelorProjectSchema.parse({ season: "WINTER" })).toEqual({ season: "WINTER" });
    expect(setBachelorProjectSchema.parse({ season: "SPRING" })).toEqual({ season: "SPRING" });
    expect(setBachelorProjectSchema.safeParse({ season: "SUMMER" }).success).toBe(false);
    expect(setBachelorProjectSchema.safeParse({}).success).toBe(false);
    expect(setBachelorProjectSchema.safeParse({ season: "WINTER", extra: 1 }).success).toBe(false);
  });
});

describe("routes", () => {
  const user = (id, role, extra = {}) => ({ _id: id, fullName: "Someone", email: `${id}@guc.edu.eg`, role, isActive: true, ...extra });
  const advisor = user("64b0000000000000000000a1", "ADVISOR", { advisorProfile: { advisingStatus: "ACTIVE" } });
  const coordinator = user("64b0000000000000000000c1", "COORDINATOR");
  const admin = user("64b0000000000000000000d1", "ADMINISTRATOR");
  const student = user("64b0000000000000000000b1", "STUDENT", { email: "s@student.guc.edu.eg" });
  const path = "/api/students/64b0000000000000000000b2/bachelor-project";

  const query = (result) => {
    const q = { select: () => q, populate: () => q, lean: () => Promise.resolve(result), then: (ok, no) => Promise.resolve(result).then(ok, no) };
    return q;
  };
  let app;
  beforeEach(() => {
    jest.isolateModules(() => {
      const models = require("../src/models");
      app = require("../src/app");
      const users = [advisor, coordinator, admin, student];
      models.User.findById.mockImplementation((id) => query(users.find((u) => u._id === String(id)) ?? null));
    });
  });
  const as = (who, method) =>
    request(app)[method](path).set("Authorization", `Bearer ${jwt.sign({ sub: who._id, role: who.role }, process.env.JWT_SECRET)}`);

  test.each([
    ["an advisor", advisor, 200],
    ["a coordinator", coordinator, 200],
    ["an administrator", admin, 403],
    ["a student", student, 403],
  ])("%s viewing, adding and removing gets %i", async (_label, who, status) => {
    expect((await as(who, "get")).status).toBe(status);
    expect((await as(who, "put").send({ season: "SPRING" })).status).toBe(status);
    expect((await as(who, "delete")).status).toBe(status);
  });

  test("the season is validated, and no token is a 401", async () => {
    expect((await as(advisor, "put").send({ season: "SUMMER" })).status).toBe(400);
    expect((await as(advisor, "put").send({})).status).toBe(400);
    expect((await request(app).get(path)).status).toBe(401);
  });
});
