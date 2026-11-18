const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => {
  const actual = jest.requireActual("../src/models");
  return { ...actual, User: { findOne: jest.fn(), findById: jest.fn() } };
});
jest.mock("../src/services/advisingSummary.service", () => ({
  getAdvisingSummary: jest.fn().mockResolvedValue({ advisingReason: "PROBATION" }),
}));

const { assessBachelorEligibility, outcomeOf } = require("../src/utils/bachelorProject");
const {
  isOnProbation,
  probationAllowanceFor,
  standardAllowanceFor,
} = require("../src/utils/creditHours");
const { describeCreditHours } = jest.requireActual("../src/services/advisingSummary.service");
const { allowance } = require("../src/services/extraHoursRules.service");

describe("standard allowance by semester (Req 59)", () => {
  test.each([
    [1, null],
    [2, null],
    [3, 34],
    [4, 34],
    [5, 30],
    [6, 30],
    [7, 28],
    [8, 24],
    [9, 24],
    [10, 24],
  ])("semester %i has %p hours", (semester, hours) => {
    expect(standardAllowanceFor(semester)).toBe(hours);
  });

  test("probation takes 25% off, any decimal rounded up", () => {
    expect([34, 30, 28, 24].map(probationAllowanceFor)).toEqual([26, 23, 21, 18]);
  });

  test("probation is the standing, or a GPA of 3.70 or above (a higher GPA is worse)", () => {
    expect(isOnProbation({ academicStanding: "PROBATION", gpa: 1.2 })).toBe(true);
    expect(isOnProbation({ academicStanding: "GOOD_ACADEMIC_STANDING", gpa: 3.7 })).toBe(true);
    expect(isOnProbation({ academicStanding: "GOOD_ACADEMIC_STANDING", gpa: 3.69 })).toBe(false);
    expect(isOnProbation({ academicStanding: "GOOD_ACADEMIC_STANDING" })).toBe(false);
  });

  test("the schedule limit uses the same rule as the summary", () => {
    expect(allowance({ currentSemester: 5, academicStanding: "GOOD_ACADEMIC_STANDING", gpa: 2 })).toEqual({
      standard: 30,
      probation: false,
    });
    expect(allowance({ currentSemester: 5, academicStanding: "PROBATION", gpa: 2 })).toEqual({
      standard: 23,
      probation: true,
    });
    expect(() => allowance({ currentSemester: 2, academicStanding: "GOOD_ACADEMIC_STANDING" })).toThrow(
      expect.objectContaining({ code: "ALLOWANCE_UNDEFINED" }),
    );
  });
});

describe("describeCreditHours", () => {
  const good = { currentSemester: 7, academicStanding: "GOOD_ACADEMIC_STANDING", gpa: 2.1 };

  test("a normal student gets the standard hours and may ask for extra", () => {
    expect(describeCreditHours(good)).toMatchObject({
      semester: 7,
      standard: 28,
      allowed: 28,
      isReduced: false,
      probation: null,
      canReceiveExtraHours: true,
      maxHours: 34,
    });
  });

  test("probation by standing reduces the hours and stops extra hours", () => {
    expect(describeCreditHours({ ...good, academicStanding: "PROBATION" })).toMatchObject({
      standard: 28,
      allowed: 21,
      isReduced: true,
      probation: { reason: "STANDING" },
      canReceiveExtraHours: false,
    });
  });

  test("probation by GPA says so and names the GPA", () => {
    expect(describeCreditHours({ ...good, gpa: 3.85 })).toMatchObject({
      allowed: 21,
      probation: { reason: "GPA", gpa: 3.85, threshold: 3.7 },
    });
  });

  test("semesters 1-2 have no allowance", () => {
    expect(describeCreditHours({ ...good, currentSemester: 2 })).toMatchObject({
      standard: null,
      allowed: null,
      isReduced: false,
    });
  });
});

describe("bachelor-project eligibility (Req 59)", () => {
  const course = (id, code) => ({ _id: id, code, name: `${code} name` });
  const english = [course("e1", "AS 102"), course("e2", "SM 101"), course("e3", "CPS 402"), course("e4", "RPW 401")];
  const core = [course("c1", "CSEN 101"), course("c2", "CSEN 202"), course("c3", "CSEN 301"), course("c4", "MATH 401")];
  const requiredCourses = [...core, ...english];
  const passedAll = (ids) => new Map(ids.map((id) => [id, ["PASSED"]]));
  const everything = [...core, ...english].map((c) => c._id);
  const assess = (statusesByCourse) => assessBachelorEligibility({ requiredCourses, englishCourses: english, statusesByCourse });

  test("an outcome is passed once any attempt passed, failed with a failed attempt, otherwise not completed", () => {
    expect(outcomeOf(["FAILED", "PASSED"])).toBe("PASSED");
    expect(outcomeOf(["FAILED", "IN_PROGRESS"])).toBe("FAILED");
    expect(outcomeOf(["UNATTENDED"])).toBe("NOT_COMPLETED");
    expect(outcomeOf(["IN_PROGRESS"])).toBe("NOT_COMPLETED");
    expect(outcomeOf()).toBe("NOT_COMPLETED");
  });

  test("everything complete is eligible", () => {
    const result = assess(passedAll(everything));
    expect(result).toMatchObject({
      isEligible: true,
      reasons: [],
      failedCourses: [],
      completedCount: 8,
      totalCount: 8,
    });
    expect(result.summary).toMatch(/^Every course of semesters 1-6/);
    // The screens already say "Eligible", so the sentence doesn't repeat it.
    expect(result.summary).not.toMatch(/eligible/i);
  });

  test.each([1, 2])("%i failed course(s) from semesters 1-6 stay eligible when English is complete", (failed) => {
    const statuses = passedAll(everything);
    core.slice(0, failed).forEach((c) => statuses.set(c._id, ["FAILED"]));
    const result = assess(statuses);
    expect(result.isEligible).toBe(true);
    expect(result.failedCourses).toHaveLength(failed);
    expect(result.completedCount).toBe(8 - failed);
    expect(result.summary).toMatch(/within the limit of 2/);
  });

  test("three failed courses are too many", () => {
    const statuses = passedAll(everything);
    core.slice(0, 3).forEach((c) => statuses.set(c._id, ["FAILED"]));
    const result = assess(statuses);
    expect(result.isEligible).toBe(false);
    expect(result.reasons).toEqual(["3 failed courses from semesters 1-6; at most 2 are allowed."]);
  });

  test("a course not completed (never taken, unattended or in progress) is not excused", () => {
    const statuses = passedAll(everything);
    statuses.set("c1", ["UNATTENDED"]);
    statuses.delete("c2");
    statuses.set("c3", ["IN_PROGRESS"]);
    const result = assess(statuses);
    expect(result.isEligible).toBe(false);
    expect(result.notCompletedCourses.map((c) => c.code)).toEqual(["CSEN 101", "CSEN 202", "CSEN 301"]);
    expect(result.reasons[0]).toMatch(/^Not completed from semesters 1-6: CSEN 101, CSEN 202, CSEN 301/);
  });

  test("incomplete English blocks eligibility even with no other problem", () => {
    const statuses = passedAll(everything);
    statuses.set("e4", ["FAILED"]);
    const result = assess(statuses);
    expect(result.isEligible).toBe(false);
    expect(result.reasons).toEqual(["English not complete: RPW 401."]);
    expect(result.english.find((c) => c.code === "RPW 401").isComplete).toBe(false);
    // A failed English course never uses up the failed-course allowance.
    expect(result.failedCourses).toEqual([]);
  });

  test("English can't be excused by the failed-course allowance, and every reason is listed", () => {
    const statuses = passedAll(everything);
    statuses.set("e1", ["FAILED"]);
    statuses.set("c1", ["FAILED"]);
    statuses.delete("c2");
    const result = assess(statuses);
    expect(result.isEligible).toBe(false);
    expect(result.reasons).toHaveLength(2);
    expect(result.reasons[0]).toMatch(/^English not complete: AS 102/);
  });

  test("a student with no enrollments is not eligible and everything is outstanding", () => {
    const result = assess(new Map());
    expect(result).toMatchObject({ isEligible: false, completedCount: 0, totalCount: 8 });
    expect(result.notCompletedCourses).toHaveLength(4);
    expect(result.english.every((c) => !c.isComplete)).toBe(true);
  });

  test("an English course that is also in the curriculum list is counted once", () => {
    const result = assessBachelorEligibility({
      requiredCourses: [...core, english[0]],
      englishCourses: [english[0]],
      englishCodes: ["AS 102"],
      statusesByCourse: new Map(),
    });
    expect(result.totalCount).toBe(5);
  });

  test("an English course the catalogue doesn't have can't be completed, so it blocks and is reported", () => {
    // Everything passed, but RPW 401 isn't in the catalogue for this major.
    const catalogue = english.filter((c) => c.code !== "RPW 401");
    const result = assessBachelorEligibility({
      requiredCourses: [...core, ...catalogue],
      englishCourses: catalogue,
      statusesByCourse: passedAll([...core, ...catalogue].map((c) => c._id)),
    });
    expect(result.isEligible).toBe(false);
    expect(result.english.find((c) => c.code === "RPW 401")).toEqual({
      code: "RPW 401",
      name: null,
      isComplete: false,
      isMissingFromCatalogue: true,
    });
    expect(result.reasons).toEqual(["RPW 401 is not in the catalogue for this major, so it can't be completed."]);
    // It still counts toward the total, so the bar can't show a finished requirement.
    expect(result.totalCount).toBe(8);
    expect(result.completedCount).toBe(7);
  });

  test("the sentence adds what the label doesn't say: the reasons when not eligible", () => {
    const statuses = passedAll(everything);
    statuses.set("e4", ["FAILED"]);
    const result = assess(statuses);
    expect(result.summary).toBe("English not complete: RPW 401.");
    expect(result.summary).toBe(result.reasons.join(" "));
  });
});

describe("GET /api/students/:studentId/advising-summary", () => {
  const user = (id, role, extra = {}) => ({ _id: id, fullName: "Someone", email: `${id}@guc.edu.eg`, role, isActive: true, ...extra });
  const advisor = user("64b0000000000000000000a1", "ADVISOR", { advisorProfile: { advisingStatus: "ACTIVE" } });
  const coordinator = user("64b0000000000000000000c1", "COORDINATOR");
  const admin = user("64b0000000000000000000d1", "ADMINISTRATOR");
  const student = user("64b0000000000000000000b1", "STUDENT", { email: "s@student.guc.edu.eg" });
  const path = "/api/students/64b0000000000000000000b2/advising-summary";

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
  const as = (who) =>
    request(app).get(path).set("Authorization", `Bearer ${jwt.sign({ sub: who._id, role: who.role }, process.env.JWT_SECRET)}`);

  test.each([
    ["an advisor", advisor, 200],
    ["a coordinator", coordinator, 200],
    ["an administrator", admin, 200],
    ["a student", student, 403],
  ])("%s gets %i", async (_label, who, status) => {
    expect((await as(who)).status).toBe(status);
  });

  test("no token is a 401", async () => {
    expect((await request(app).get(path)).status).toBe(401);
  });
});
