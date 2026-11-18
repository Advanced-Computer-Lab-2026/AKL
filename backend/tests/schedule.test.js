const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findById: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
  Schedule: { findOne: jest.fn() },
  GroupSchedule: { findOne: jest.fn(), findById: jest.fn(), create: jest.fn() },
  ScheduleTemplate: { findOne: jest.fn(), findById: jest.fn(), create: jest.fn(), exists: jest.fn() },
  SlotGroup: { find: jest.fn(), updateOne: jest.fn(), updateMany: jest.fn() },
  Course: { find: jest.fn() },
  CourseOffering: { find: jest.fn() },
  ActivityLog: { create: jest.fn() },
  // No extra-hours request is waiting, so the calculated status (Req 59) is the stored one.
  ExtraHoursRequest: {
    find: jest.fn(() => {
      const q = { select: () => q, lean: async () => [] };
      return q;
    }),
  },
  // No graduation plan fixes the student's courses (graduationPlanLock.service.js).
  GraduationPlan: {
    findOne: jest.fn(() => {
      const q = { select: () => q, session: () => q, lean: async () => null };
      return q;
    }),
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
  coordinator: { _id: "c1", role: "COORDINATOR", isActive: true, fullName: "Mona", email: "m@guc.edu.eg" },
  advisor: { _id: "ad", role: "ADVISOR", isActive: true },
  student: { _id: "5e", role: "STUDENT", isActive: true, fullName: "Sara" },
  other: { _id: "5f", role: "STUDENT", isActive: true, fullName: "Other" },
};
const oid = (user) => "64b0000000000000000000" + user._id;
const STUDENT_OID = oid(users.student);
const bearer = (user) => ({
  Authorization: `Bearer ${jwt.sign({ sub: oid(user), role: user.role }, process.env.JWT_SECRET)}`,
});

let app, models;

beforeEach(() => {
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });
  const byOid = Object.fromEntries(Object.values(users).map((u) => [oid(u), u]));
  models.User.findById.mockImplementation((id) => query(byOid[String(id)] ?? null));
  models.AcademicTerm.findOne.mockReturnValue(query({ _id: "term1", season: "FALL" }));
  models.SlotGroup.find.mockReturnValue(
    query([{ _id: "L1", type: "LECTURE", groupNumber: 1, day: "SUNDAY", startTime: "08:30", endTime: "10:00", room: "C3.101" }]),
  );
  models.Course.find.mockReturnValue(query([{ _id: "c-1", code: "CSEN 501", name: "Databases", creditHours: 4, offeringSeasons: ["FALL"], majors: ["CS"], recommendedSemester: 5 }]));
});

const schedule = (workflowStatus) => ({
  _id: "sch1",
  term: "term1",
  scheduleType: "ADVISING",
  workflowStatus,
  entries: [{ offering: "o1", course: "c-1", lectureSlot: "L1" }],
});

describe("GET /api/schedules/me", () => {
  test("hides an advising draft from the student", async () => {
    models.Schedule.findOne.mockReturnValue(query(schedule("DRAFT")));
    const res = await request(app).get("/api/schedules/me").set(bearer(users.student));
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("SCHEDULE_NOT_FOUND");
  });

  test("shows a review-ready schedule as a weekly calendar with days off", async () => {
    models.Schedule.findOne.mockReturnValue(query(schedule("READY_FOR_STUDENT_REVIEW")));
    const res = await request(app).get("/api/schedules/me").set(bearer(users.student));
    expect(res.status).toBe(200);
    expect(res.body.data.week.SUNDAY).toHaveLength(1);
    expect(res.body.data.week.SUNDAY[0]).toMatchObject({ courseCode: "CSEN 501", room: "C3.101" });
    expect(res.body.data.daysOff).toEqual(["SATURDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY"]);
  });

  test("shows a normal student's group and tutorial (their template)", async () => {
    models.Schedule.findOne.mockReturnValue(
      query({ ...schedule("SCHEDULE_ASSIGNED"), scheduleType: "STANDARD", template: "tpl1", groupNumber: 3 }),
    );
    models.ScheduleTemplate.findById.mockReturnValue(query({ _id: "tpl1", templateIdentifier: "T2" }));
    const res = await request(app).get("/api/schedules/me").set(bearer(users.student));
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ groupNumber: 3, tutorial: "T2" });
  });

  test("an advising schedule has no tutorial", async () => {
    models.Schedule.findOne.mockReturnValue(query(schedule("READY_FOR_STUDENT_REVIEW")));
    const res = await request(app).get("/api/schedules/me").set(bearer(users.student));
    expect(res.body.data.tutorial).toBeNull();
    expect(models.ScheduleTemplate.findById).not.toHaveBeenCalled();
  });

  test("skips an entry whose course no longer exists instead of failing", async () => {
    models.Schedule.findOne.mockReturnValue(query(schedule("READY_FOR_STUDENT_REVIEW")));
    models.Course.find.mockReturnValue(query([]));
    const res = await request(app).get("/api/schedules/me").set(bearer(users.student));
    expect(res.status).toBe(200);
    expect(res.body.data.courses).toEqual([]);
    expect(res.body.data.week.SUNDAY).toEqual([]);
  });
});

describe("GET /api/students/:studentId/schedule", () => {
  test("lets an advisor see a draft", async () => {
    models.Schedule.findOne.mockReturnValue(query(schedule("DRAFT")));
    const res = await request(app).get(`/api/students/${STUDENT_OID}/schedule`).set(bearer(users.advisor));
    expect(res.status).toBe(200);
  });

  test("forbids students from using the staff route", async () => {
    const res = await request(app).get(`/api/students/${STUDENT_OID}/schedule`).set(bearer(users.other));
    expect(res.status).toBe(403);
  });
});

const TEMPLATE_ID = "64b000000000000000000a01";
const GROUP_ID = "64b000000000000000000a02";
const OFFERING_ID = "64b000000000000000000b01";
const LECTURE_ID = "64b000000000000000000c01";
const TUTORIAL_ID = "64b000000000000000000c02";

describe("PUT /api/students/:studentId/standard-schedule", () => {
  const assign = (user = users.coordinator, templateId = TEMPLATE_ID) =>
    request(app).put(`/api/students/${STUDENT_OID}/standard-schedule`).set(bearer(user)).send({ templateId });

  test("is coordinator-only", async () => {
    expect((await assign(users.advisor)).status).toBe(403);
  });

  test("rejects an invalid template id with a field error", async () => {
    const res = await assign(users.coordinator, "nope");
    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.templateId).toBeDefined();
  });

  test("rejects advising students", async () => {
    users.student.studentProfile = { studentType: "ADVISING", major: "CS", currentSemester: 3 };
    const res = await assign();
    expect(res.body.error.code).toBe("NOT_A_NORMAL_STUDENT");
  });

  test("refuses an unpublished template and reports a missing one", async () => {
    users.student.studentProfile = { studentType: "NORMAL", major: "CS", currentSemester: 5 };
    models.ScheduleTemplate.findOne.mockReturnValue(Promise.resolve({ publicationStatus: "UNPUBLISHED" }));
    expect((await assign()).body.error.code).toBe("TEMPLATE_NOT_PUBLISHED");
    models.ScheduleTemplate.findOne.mockReturnValue(Promise.resolve(null));
    expect((await assign()).body.error.code).toBe("TEMPLATE_NOT_FOUND");
  });

  test("refuses a template whose group is for another major or semester", async () => {
    users.student.studentProfile = { studentType: "NORMAL", major: "CS", currentSemester: 5 };
    models.ScheduleTemplate.findOne.mockReturnValue(
      Promise.resolve({ publicationStatus: "PUBLISHED", groupSchedule: GROUP_ID }),
    );
    models.GroupSchedule.findById.mockReturnValue(Promise.resolve({ major: "DMET", semester: 5, groupNumber: 1 }));
    expect((await assign()).body.error.code).toBe("TEMPLATE_MISMATCH");
  });
});

describe("group schedules and templates", () => {
  const lecture = { _id: LECTURE_ID, offering: OFFERING_ID, type: "LECTURE", day: "SUNDAY", startTime: "08:30", endTime: "10:00" };
  const tutorial = (startTime, endTime) => ({
    _id: TUTORIAL_ID,
    offering: OFFERING_ID,
    type: "TUTORIAL",
    day: "SUNDAY",
    startTime,
    endTime,
  });
  const group = { _id: GROUP_ID, term: "term1", entries: [{ offering: OFFERING_ID, lectureSlot: LECTURE_ID }] };
  const createTemplate = (entry) =>
    request(app)
      .post("/api/schedule-templates")
      .set(bearer(users.coordinator))
      .send({ groupSchedule: GROUP_ID, templateIdentifier: "1", entries: [{ offering: OFFERING_ID, ...entry }] });

  beforeEach(() => {
    models.GroupSchedule.findOne.mockReturnValue(Promise.resolve(group));
    models.CourseOffering.find.mockReturnValue(query([{ _id: OFFERING_ID, course: "c-1" }]));
  });

  test.each(["/api/group-schedules", "/api/schedule-templates"])(
    "%s rejects a non-numeric semester filter",
    async (path) => {
      const res = await request(app).get(`${path}?semester=abc`).set(bearer(users.coordinator));
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    },
  );

  test("a group schedule holds lectures only", async () => {
    const res = await request(app)
      .post("/api/group-schedules")
      .set(bearer(users.coordinator))
      .send({ major: "CS", semester: 5, groupNumber: 1, entries: [{ offering: OFFERING_ID, tutorialSlot: TUTORIAL_ID }] });
    expect(res.status).toBe(400);
  });

  test("a template cannot override the group's lecture", async () => {
    expect((await createTemplate({ lectureSlot: LECTURE_ID })).status).toBe(400);
  });

  test("a template copies the group's lectures and adds the picked tutorial", async () => {
    models.SlotGroup.find.mockReturnValue(query([lecture, tutorial("10:15", "11:45")]));
    models.ScheduleTemplate.create.mockImplementation(async (doc) => doc);
    const res = await createTemplate({ tutorialSlot: TUTORIAL_ID });
    expect(res.status).toBe(201);
    expect(res.body.data.entries).toEqual([
      { offering: OFFERING_ID, course: "c-1", lectureSlot: LECTURE_ID, tutorialSlot: TUTORIAL_ID },
    ]);
    expect(res.body.data.groupSchedule).toBe(GROUP_ID);
  });

  test("a tutorial that clashes with a prepopulated lecture is rejected", async () => {
    models.SlotGroup.find.mockReturnValue(query([lecture, tutorial("09:00", "10:30")]));
    const res = await createTemplate({ tutorialSlot: TUTORIAL_ID });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("SLOT_CLASH");
    expect(models.ScheduleTemplate.create).not.toHaveBeenCalled();
  });

  const moveTemplate = () => {
    const template = {
      groupSchedule: "64b000000000000000000a99",
      entries: [{ offering: OFFERING_ID, tutorialSlot: TUTORIAL_ID }],
      set: jest.fn(),
      save: jest.fn(async () => template),
    };
    models.ScheduleTemplate.findById.mockReturnValue(Promise.resolve(template));
    return {
      template,
      res: request(app)
        .patch("/api/schedule-templates/64b000000000000000000c01")
        .set(bearer(users.coordinator))
        .send({ groupSchedule: GROUP_ID }),
    };
  };

  test("a template moves to another group when its picks do not clash with the new lectures", async () => {
    models.SlotGroup.find.mockReturnValue(query([lecture, tutorial("10:15", "11:45")]));
    const { template, res } = moveTemplate();
    expect((await res).status).toBe(200);
    expect(template.set).toHaveBeenCalledWith(
      expect.objectContaining({
        groupSchedule: GROUP_ID,
        entries: [{ offering: OFFERING_ID, course: "c-1", lectureSlot: LECTURE_ID, tutorialSlot: TUTORIAL_ID }],
      }),
    );
  });

  test("a template cannot move to a group whose lectures clash with its tutorials", async () => {
    models.SlotGroup.find.mockReturnValue(query([lecture, tutorial("09:00", "10:30")]));
    const res = await moveTemplate().res;
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("SLOT_CLASH");
  });

  test("a course outside the group cannot be added", async () => {
    const res = await request(app)
      .post("/api/schedule-templates")
      .set(bearer(users.coordinator))
      .send({ groupSchedule: GROUP_ID, templateIdentifier: "1", entries: [{ offering: "64b000000000000000000b99" }] });
    expect(res.body.error.code).toBe("OFFERING_NOT_IN_GROUP");
  });

  test("a group with templates is locked", async () => {
    models.ScheduleTemplate.exists.mockReturnValue(Promise.resolve({ _id: TEMPLATE_ID }));
    const res = await request(app)
      .patch(`/api/group-schedules/${GROUP_ID}`)
      .set(bearer(users.coordinator))
      .send({ groupNumber: 2 });
    expect(res.body.error.code).toBe("GROUP_HAS_TEMPLATES");
  });
});

describe("GET /api/schedule-templates/options", () => {
  test("lists current-term offerings with their slots for the coordinator", async () => {
    models.CourseOffering.find.mockReturnValue(query([{ _id: "o1", course: "c-1" }]));
    models.SlotGroup.find.mockReturnValue(
      query([{ _id: "L1", offering: "o1", type: "LECTURE", groupNumber: 1, day: "SUNDAY", startTime: "08:30", endTime: "10:00", room: "H3" }]),
    );
    const res = await request(app).get("/api/schedule-templates/options").set(bearer(users.coordinator));
    expect(res.status).toBe(200);
    expect(res.body.data[0]).toMatchObject({ offering: "o1", courseCode: "CSEN 501", isInSeason: true, recommendedSemester: 5 });
    expect(res.body.data[0].slots[0]).toMatchObject({ id: "L1", type: "LECTURE" });
  });

  test("includes each slot's capacity and remaining seats", async () => {
    models.CourseOffering.find.mockReturnValue(query([{ _id: "o1", course: "c-1" }]));
    models.SlotGroup.find.mockReturnValue(
      query([
        { _id: "L1", offering: "o1", type: "LECTURE", groupNumber: 1, day: "SUNDAY", startTime: "08:30", endTime: "10:00", room: "H3", maxCapacity: 120, assignedCount: 85 },
        { _id: "T1", offering: "o1", type: "TUTORIAL", groupNumber: 1, day: "MONDAY", startTime: "10:15", endTime: "11:45", room: "C7", maxCapacity: 25, assignedCount: 25 },
        { _id: "B1", offering: "o1", type: "LAB", groupNumber: 1, day: "TUESDAY", startTime: "08:30", endTime: "10:00", room: "L1", maxCapacity: 20 },
      ]),
    );
    const res = await request(app).get("/api/schedules/options").set(bearer(users.coordinator));
    expect(res.status).toBe(200);
    expect(res.body.data[0].slots.map(({ id, maxCapacity, remaining }) => ({ id, maxCapacity, remaining }))).toEqual([
      { id: "L1", maxCapacity: 120, remaining: 35 },
      { id: "T1", maxCapacity: 25, remaining: 0 },
      { id: "B1", maxCapacity: 20, remaining: 20 },
    ]);
  });

  test("skips an offering whose course no longer exists", async () => {
    models.CourseOffering.find.mockReturnValue(query([{ _id: "o1", course: "c-1" }, { _id: "o2", course: "gone" }]));
    models.SlotGroup.find.mockReturnValue(query([]));
    const res = await request(app).get("/api/schedule-templates/options").set(bearer(users.coordinator));
    expect(res.status).toBe(200);
    expect(res.body.data.map((o) => o.offering)).toEqual(["o1"]);
  });
});
