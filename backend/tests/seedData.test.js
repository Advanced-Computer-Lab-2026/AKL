const {
  SlotGroup,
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
  MOCK_SLOTS,
  MOCK_SLOT_GROUP_DEFAULTS,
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

describe("mock slot groups (Req 33)", () => {
  const fakeId = "64b000000000000000000008";
  const toMinutes = (time) => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  };

  test("slot types per course match the curriculum sheet", () => {
    const typesOf = (code) => Object.keys(MOCK_SLOTS[code]).sort();
    const ALL = ["LAB", "LECTURE", "TUTORIAL"];
    const LT = ["LECTURE", "TUTORIAL"];

    for (const code of ["CSEN 301", "CSEN 501", "ELCT 301"]) expect(typesOf(code)).toEqual(ALL);
    for (const code of ["CSEN 502", "CSEN 503", "CSEN 605", "MATH 301", "MATH 501", "PHYST 301"]) {
      expect(typesOf(code)).toEqual(LT);
    }
    expect(typesOf("PHYSP 301")).toEqual(["LAB"]);
  });

  test("every course in a mock schedule has mock slots, and every slotted course exists", () => {
    const courseCodes = MOCK_COURSES.map((course) => course.code);
    for (const code of Object.keys(MOCK_SLOTS)) expect(courseCodes).toContain(code);
    for (const plan of Object.values(MOCK_SCHEDULES)) {
      for (const code of plan.courses) expect(MOCK_SLOTS[code]).toBeDefined();
    }
  });

  test("every mock slot group passes the SlotGroup model rules", async () => {
    for (const slotsByType of Object.values(MOCK_SLOTS)) {
      for (const [type, data] of Object.entries(slotsByType)) {
        await expect(
          new SlotGroup({
            ...data,
            ...MOCK_SLOT_GROUP_DEFAULTS[type],
            type,
            offering: fakeId,
            term: fakeId,
            assignedCount: 0,
          }).validate(),
        ).resolves.toBeUndefined();
      }
    }
  });

  test("times are zero-padded HH:mm, end after start, days Saturday to Thursday", () => {
    const DAYS = ["SATURDAY", "SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY"];
    for (const slotsByType of Object.values(MOCK_SLOTS)) {
      for (const data of Object.values(slotsByType)) {
        expect(data.startTime).toMatch(/^\d{2}:\d{2}$/);
        expect(data.endTime).toMatch(/^\d{2}:\d{2}$/);
        expect(toMinutes(data.endTime)).toBeGreaterThan(toMinutes(data.startTime));
        expect(DAYS).toContain(data.day);
        expect(data.room).toBeTruthy();
      }
    }
  });

  test.each(Object.keys(MOCK_SCHEDULES))("%s has no clashing slots", (email) => {
    const meetings = MOCK_SCHEDULES[email].courses.flatMap((code) =>
      Object.values(MOCK_SLOTS[code]).map((data) => ({ code, ...data })),
    );

    for (let i = 0; i < meetings.length; i += 1) {
      for (let j = i + 1; j < meetings.length; j += 1) {
        const a = meetings[i];
        const b = meetings[j];
        const overlaps =
          a.day === b.day &&
          toMinutes(a.startTime) < toMinutes(b.endTime) &&
          toMinutes(b.startTime) < toMinutes(a.endTime);
        expect({ a: `${a.code} ${a.day} ${a.startTime}`, b: `${b.code} ${b.day} ${b.startTime}`, overlaps })
          .toMatchObject({ overlaps: false });
      }
    }
  });

  test("assignedCount (mock schedules per slot) never exceeds maxCapacity", () => {
    for (const [code, slotsByType] of Object.entries(MOCK_SLOTS)) {
      const references = Object.values(MOCK_SCHEDULES).filter((plan) =>
        plan.courses.includes(code),
      ).length;
      for (const type of Object.keys(slotsByType)) {
        expect(references).toBeLessThanOrEqual(MOCK_SLOT_GROUP_DEFAULTS[type].maxCapacity);
      }
    }
  });
});

describe("mock advising-list data (Req 36)", () => {
  const advisingStudents = STUDENTS.filter(
    (student) => student.studentProfile.studentType === "ADVISING",
  );
  const advisingPlans = Object.entries(MOCK_SCHEDULES).filter(
    ([, plan]) => plan.scheduleType === "ADVISING",
  );

  test("every advising workflow status appears in at least one mock schedule", () => {
    const seeded = new Set(advisingPlans.map(([, plan]) => plan.workflowStatus));
    const { AdvisingWorkflowStatus } = require("../src/models/enums");

    expect(seeded).toEqual(new Set(Object.values(AdvisingWorkflowStatus)));
  });

  test("placeholder update times are valid dates inside the mock term", () => {
    for (const [, plan] of advisingPlans) {
      if (!plan.statusUpdatedAt) continue;
      const time = new Date(plan.statusUpdatedAt).getTime();
      expect(Number.isNaN(time)).toBe(false);
      expect(time).toBeGreaterThanOrEqual(MOCK_TERM.termStart.getTime());
      expect(time).toBeLessThanOrEqual(MOCK_TERM.termEnd.getTime());
    }
  });

  test("placeholder blocking steps are non-empty text, and processed schedules have none", () => {
    for (const [, plan] of advisingPlans) {
      if (plan.workflowStatus === "PROCESSED") expect(plan.blockingStep).toBeUndefined();
      if (plan.blockingStep !== undefined) expect(plan.blockingStep.trim()).not.toBe("");
    }
  });

  test("an advisor's 'Other students' view needs a second page of 10", () => {
    const nadasOwn = advisingStudents.filter(
      (student) => student.advisorEmail === "nada.fawzy@guc.edu.eg",
    ).length;

    expect(advisingStudents.length - nadasOwn).toBeGreaterThan(10);
  });

  test("every advisor referenced by a mock advising student exists", () => {
    const advisorEmails = ADVISORS.map((advisor) => advisor.email);
    for (const student of advisingStudents) {
      if (student.advisorEmail) expect(advisorEmails).toContain(student.advisorEmail);
    }
  });
});
