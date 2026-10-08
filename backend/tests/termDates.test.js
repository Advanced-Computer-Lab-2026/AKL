const {
  TermStatus,
  findTermDateIssues,
  fromTermDates,
  getTermStatus,
  isAcademicYear,
  isDateOnly,
  toTermDates,
} = require("../src/utils/termDates");

const VALID = {
  termStart: "2026-09-01",
  teachingStart: "2026-09-20",
  teachingEnd: "2027-01-10",
  termEnd: "2027-01-31",
  advisingDeadline: "2026-10-15",
  swapDeadline: "2026-10-31",
};

const issuesFor = (overrides) =>
  findTermDateIssues(toTermDates({ ...VALID, ...overrides }));
const fieldsOf = (issues) => issues.map(({ field }) => field);

describe("isDateOnly", () => {
  test.each(["2026-09-01", "2028-02-29"])("accepts %s", (value) => {
    expect(isDateOnly(value)).toBe(true);
  });

  test.each(["2026-02-31", "2027-02-29", "2026-9-1", "01/09/2026", "", null, 20260901])(
    "rejects %p",
    (value) => {
      expect(isDateOnly(value)).toBe(false);
    },
  );
});

describe("isAcademicYear", () => {
  test("accepts two consecutive years joined by a hyphen", () => {
    expect(isAcademicYear("2026-2027")).toBe(true);
  });

  test.each(["2026-2028", "2027-2026", "2026/2027", "26-27", "2026", ""])(
    "rejects %p",
    (value) => {
      expect(isAcademicYear(value)).toBe(false);
    },
  );
});

describe("toTermDates / fromTermDates", () => {
  test("stores start dates at the first instant and end/deadline dates at the last instant of the day (UTC)", () => {
    const dates = toTermDates(VALID);

    expect(dates.termStart.toISOString()).toBe("2026-09-01T00:00:00.000Z");
    expect(dates.teachingStart.toISOString()).toBe("2026-09-20T00:00:00.000Z");
    expect(dates.teachingEnd.toISOString()).toBe("2027-01-10T23:59:59.999Z");
    expect(dates.termEnd.toISOString()).toBe("2027-01-31T23:59:59.999Z");
    expect(dates.advisingDeadline.toISOString()).toBe("2026-10-15T23:59:59.999Z");
    expect(dates.swapDeadline.toISOString()).toBe("2026-10-31T23:59:59.999Z");
  });

  test("only converts the fields that were given", () => {
    expect(Object.keys(toTermDates({ swapDeadline: "2026-10-31" }))).toEqual([
      "swapDeadline",
    ]);
  });

  test("round-trips back to the same calendar days", () => {
    expect(fromTermDates(toTermDates(VALID))).toEqual(VALID);
  });
});

describe("findTermDateIssues", () => {
  test("a well-ordered term has no issues", () => {
    expect(issuesFor({})).toEqual([]);
  });

  test("teaching may start on the first day of the term and end on its last day", () => {
    expect(issuesFor({ teachingStart: "2026-09-01", teachingEnd: "2027-01-31" })).toEqual(
      [],
    );
  });

  test("a one-day teaching period is allowed", () => {
    expect(issuesFor({ teachingStart: "2026-10-01", teachingEnd: "2026-10-01" })).toEqual(
      [],
    );
  });

  test("a deadline on the last day of the term is allowed", () => {
    expect(issuesFor({ advisingDeadline: "2027-01-31" })).toEqual([]);
  });

  test("flags a term that ends before it starts", () => {
    expect(fieldsOf(issuesFor({ termEnd: "2026-08-01" }))).toContain("termEnd");
  });

  test("flags teaching that starts before the term", () => {
    expect(fieldsOf(issuesFor({ teachingStart: "2026-08-31" }))).toEqual([
      "teachingStart",
    ]);
  });

  test("flags teaching that ends before it starts", () => {
    expect(fieldsOf(issuesFor({ teachingEnd: "2026-09-19" }))).toEqual(["teachingEnd"]);
  });

  test("flags teaching that ends after the term", () => {
    expect(fieldsOf(issuesFor({ teachingEnd: "2027-02-01" }))).toEqual(["teachingEnd"]);
  });

  test.each([
    ["advisingDeadline", "2026-08-31"],
    ["advisingDeadline", "2027-02-01"],
    ["swapDeadline", "2026-08-31"],
    ["swapDeadline", "2027-02-01"],
  ])("flags %s outside the term (%s)", (field, value) => {
    expect(fieldsOf(issuesFor({ [field]: value }))).toEqual([field]);
  });

  test("reports every broken rule at once", () => {
    const fields = fieldsOf(
      issuesFor({ teachingStart: "2026-08-01", advisingDeadline: "2028-01-01" }),
    );

    expect(fields).toEqual(expect.arrayContaining(["teachingStart", "advisingDeadline"]));
  });
});

describe("getTermStatus", () => {
  const term = toTermDates(VALID);

  test.each([
    ["2026-08-31T12:00:00Z", TermStatus.UPCOMING],
    ["2026-09-01T00:00:00Z", TermStatus.CURRENT],
    ["2027-01-31T23:59:59Z", TermStatus.CURRENT],
    ["2027-02-01T00:00:00Z", TermStatus.PAST],
  ])("at %s the term is %s", (now, expected) => {
    expect(getTermStatus(term, new Date(now))).toBe(expected);
  });
});
