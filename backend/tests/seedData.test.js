const {
  AcademicTerm,
  Course,
  CourseOffering,
  Schedule,
  User,
} = require("../src/models");
const {
  REGISTERED_COURSES_VISIBILITY,
} = require("../src/services/studentCourses.service");
const {
  ADVISORS,
  MOCK_COURSES,
  MOCK_SCHEDULES,
  MOCK_TERM,
  SEED_DATE,
  STAFF,
  STUDENTS,
} = require("../src/scripts/seedData");

// Every seeded account must pass the same model rules the real seed enforces.
describe("seed data", () => {
  const advisorProfile = {
    advisingStatus: "ACTIVE",
    addedAt: SEED_DATE,
    addedBy: "64b000000000000000000008",
  };

  const accounts = [
    ...STAFF,
    ...ADVISORS.map((data) => ({ ...data, role: "ADVISOR", advisorProfile })),
    ...STUDENTS.map(({ advisorEmail, ...data }) => ({ ...data, role: "STUDENT" })),
  ];

  test.each(accounts.map((account) => [account.email, account]))(
    "%s is valid",
    async (email, account) => {
      await expect(
        new User({ ...account, passwordHash: "x" }).validate(),
      ).resolves.toBeUndefined();
    },
  );

  test("covers every role, unique emails, and an inactive user", () => {
    const roles = new Set(accounts.map((account) => account.role));
    expect(roles).toEqual(
      new Set(["STUDENT", "ADVISOR", "COORDINATOR", "ADMINISTRATOR"]),
    );
    expect(new Set(accounts.map((a) => a.email)).size).toBe(accounts.length);
    expect(accounts.some((account) => account.isActive === false)).toBe(true);
  });
});

describe("student test scenarios", () => {
  test("student ids are unique and all in the XX-XXXX / XX-XXXXX format", () => {
    const ids = STUDENTS.map((student) => student.studentProfile.studentId);

    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toMatch(/^\d{2}-\d{4,5}$/);
    }
  });

  // What the Courses page should show for each seeded student, by the real
  // visibility rule. "courses" = the list is shown; otherwise the empty reason.
  const EXPECTED = {
    "sara.ahmed@student.guc.edu.eg": "courses",
    "omar.khaled@student.guc.edu.eg": "courses",
    "mariam.saeed@student.guc.edu.eg": "courses",
    "adam.mostafa@student.guc.edu.eg": "courses",
    "dina.fathy@student.guc.edu.eg": "courses",
    "nour.sherif@student.guc.edu.eg": "EMPTY",
    "ziad.hossam@student.guc.edu.eg": "NO_SCHEDULE",
    "youssef.ali@student.guc.edu.eg": "courses",
    "farida.samir@student.guc.edu.eg": "courses",
    "laila.mahmoud@student.guc.edu.eg": "NOT_FINALIZED",
    "tamer.wael@student.guc.edu.eg": "NOT_FINALIZED",
    "yara.magdy@student.guc.edu.eg": "NOT_FINALIZED",
    "hassan.ibrahim@student.guc.edu.eg": "NOT_FINALIZED",
    "malak.nabil@student.guc.edu.eg": "NOT_FINALIZED",
  };

  test.each(Object.entries(EXPECTED))("%s -> %s", (email, expected) => {
    const student = STUDENTS.find((s) => s.email === email);
    const plan = MOCK_SCHEDULES[email];
    const isAdvising = student.studentProfile.studentType === "ADVISING";

    let outcome;
    if (!plan) {
      outcome = isAdvising ? "NOT_FINALIZED" : "NO_SCHEDULE";
    } else if (
      !REGISTERED_COURSES_VISIBILITY[plan.scheduleType]?.includes(plan.workflowStatus)
    ) {
      outcome = isAdvising ? "NOT_FINALIZED" : "NO_SCHEDULE";
    } else {
      outcome = plan.courses.length ? "courses" : "EMPTY";
    }

    expect(outcome).toBe(expected);
  });

  test("every normal workflow status is covered by at least one seeded normal student", () => {
    const covered = new Set(
      Object.values(MOCK_SCHEDULES)
        .filter((plan) => plan.scheduleType === "STANDARD")
        .map((plan) => plan.workflowStatus),
    );

    expect(covered).toEqual(
      new Set([
        "SCHEDULE_ASSIGNED",
        "SWAP_REQUEST_OPEN",
        "SWAP_COMPLETED",
        "SWAP_WITHDRAWN",
        "SWAP_EXPIRED",
      ]),
    );
  });
});

describe("mock registered-courses data", () => {
  const fakeId = "64b000000000000000000008";
  const hoursByCode = Object.fromEntries(
    MOCK_COURSES.map((course) => [course.code, course.creditHours]),
  );
  const total = (email) =>
    MOCK_SCHEDULES[email].courses.reduce((sum, code) => sum + hoursByCode[code], 0);

  test("the mock term and every mock course pass the model rules", async () => {
    await expect(
      new AcademicTerm({ ...MOCK_TERM, createdBy: fakeId }).validate(),
    ).resolves.toBeUndefined();

    for (const course of MOCK_COURSES) {
      await expect(
        new Course({ ...course, createdBy: fakeId }).validate(),
      ).resolves.toBeUndefined();
    }
  });

  test("a published offering per mock course passes the model rules", async () => {
    await expect(
      new CourseOffering({
        course: fakeId,
        term: fakeId,
        publicationStatus: "PUBLISHED",
        createdBy: fakeId,
      }).validate(),
    ).resolves.toBeUndefined();
  });

  test("course codes are unique and already uppercase", () => {
    const codes = MOCK_COURSES.map((course) => course.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.every((code) => code === code.toUpperCase())).toBe(true);
  });

  test("curriculum placement: semester 3 common, semester 5 common except CSEN 502 (CS only)", () => {
    const course = (code) => MOCK_COURSES.find((c) => c.code === code);

    for (const code of ["MATH 301", "PHYST 301", "PHYSP 301", "ELCT 301", "CSEN 301"]) {
      expect(course(code)).toMatchObject({ recommendedSemester: 3, majors: ["CS", "DMET"] });
    }
    for (const code of ["MATH 501", "CSEN 501", "CSEN 503", "CSEN 605"]) {
      expect(course(code)).toMatchObject({ recommendedSemester: 5, majors: ["CS", "DMET"] });
    }
    expect(course("CSEN 502")).toMatchObject({ recommendedSemester: 5, majors: ["CS"] });
  });

  test("Sara is STANDARD/SCHEDULE_ASSIGNED with 27 hours; Youssef is ADVISING/PROCESSED with 24", () => {
    expect(MOCK_SCHEDULES["sara.ahmed@student.guc.edu.eg"]).toMatchObject({
      scheduleType: "STANDARD",
      workflowStatus: "SCHEDULE_ASSIGNED",
    });
    expect(total("sara.ahmed@student.guc.edu.eg")).toBe(27);

    expect(MOCK_SCHEDULES["youssef.ali@student.guc.edu.eg"]).toMatchObject({
      scheduleType: "ADVISING",
      workflowStatus: "PROCESSED",
    });
    expect(total("youssef.ali@student.guc.edu.eg")).toBe(24);
  });

  test("Laila is an ADVISING DRAFT with 2 courses, so her courses stay hidden", () => {
    const laila = MOCK_SCHEDULES["laila.mahmoud@student.guc.edu.eg"];

    expect(laila).toMatchObject({ scheduleType: "ADVISING", workflowStatus: "DRAFT" });
    expect(laila.courses).toHaveLength(2);
  });

  test("only existing students get schedules, and the processing advisor exists", () => {
    const studentEmails = STUDENTS.map((student) => student.email);
    const advisorEmails = ADVISORS.map((advisor) => advisor.email);

    for (const [email, plan] of Object.entries(MOCK_SCHEDULES)) {
      expect(studentEmails).toContain(email);
      if (plan.processedByEmail) {
        expect(advisorEmails).toContain(plan.processedByEmail);
      }
    }
  });

  test("every mock schedule references mock courses and passes the model rules", async () => {
    for (const plan of Object.values(MOCK_SCHEDULES)) {
      for (const code of plan.courses) {
        expect(hoursByCode[code]).toBeDefined();
      }

      await expect(
        new Schedule({
          student: fakeId,
          term: fakeId,
          scheduleType: plan.scheduleType,
          workflowStatus: plan.workflowStatus,
          statusUpdatedAt: SEED_DATE,
          entries: plan.courses.map(() => ({ offering: fakeId, course: fakeId })),
        }).validate(),
      ).resolves.toBeUndefined();
    }
  });

  test("no courseEnrollments data is seeded for this feature", () => {
    expect(require("../src/scripts/seedData").MOCK_ENROLLMENTS).toBeUndefined();
  });
});
