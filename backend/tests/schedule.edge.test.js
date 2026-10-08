const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findById: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
  Schedule: Object.assign(jest.fn(), { findOne: jest.fn(), updateOne: jest.fn() }),
  GroupSchedule: { findOne: jest.fn(), findById: jest.fn(), create: jest.fn(), find: jest.fn() },
  ScheduleTemplate: { findOne: jest.fn(), findById: jest.fn(), create: jest.fn(), exists: jest.fn(), find: jest.fn() },
  SlotGroup: { find: jest.fn(), updateOne: jest.fn(), updateMany: jest.fn() },
  Course: { find: jest.fn() },
  CourseOffering: { find: jest.fn() },
  ActivityLog: { create: jest.fn() },
}));

const query = (result) => {
  const q = { select: () => q, sort: () => q, lean: () => q, then: (a, b) => Promise.resolve(result).then(a, b) };
  return q;
};

const id = (n) => `64b${String(n).padStart(21, "0")}`;
const users = {
  coordinator: { _id: id(1), role: "COORDINATOR", isActive: true, fullName: "Mona", email: "m@guc.edu.eg" },
  advisor: { _id: id(2), role: "ADVISOR", isActive: true, fullName: "Adv", email: "a@guc.edu.eg" },
  admin: { _id: id(3), role: "ADMINISTRATOR", isActive: true },
  student: { _id: id(4), role: "STUDENT", isActive: true, fullName: "Sara" },
  other: { _id: id(5), role: "STUDENT", isActive: true, fullName: "Other" },
};
const bearer = (u) => ({ Authorization: `Bearer ${jwt.sign({ sub: u._id, role: u.role }, process.env.JWT_SECRET)}` });

const TEMPLATE = id(10);
const GROUP = id(11);
const OFFERING = id(12);
const LEC = id(13);
const TUT = id(14);
const LAB = id(15);
const GHOST = id(99);

let app, models;

beforeEach(() => {
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });
  jest.resetAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {}); // expected 500s log noise
  models.Schedule.mockImplementation(function Schedule(doc) {
    Object.assign(this, doc);
    this.set = jest.fn((patch) => Object.assign(this, patch));
    this.save = jest.fn().mockResolvedValue(this);
  });
  users.student.isActive = true;
  Object.values(users).forEach((u) => delete u.studentProfile);
  const byId = Object.fromEntries(Object.values(users).map((u) => [u._id, u]));
  models.User.findById.mockImplementation((i) => query(byId[String(i)] ?? null));
  models.AcademicTerm.findOne.mockReturnValue(query({ _id: "term1" }));
  models.SlotGroup.find.mockReturnValue(query([]));
  models.Course.find.mockReturnValue(query([{ _id: "c1", code: "CSEN 501", name: "Databases", creditHours: 4 }]));
  models.ActivityLog.create.mockResolvedValue({});
  models.Schedule.updateOne.mockResolvedValue({ modifiedCount: 1 });
});

const slot = (_id, type, day, startTime, endTime, extra = {}) => ({
  _id,
  offering: OFFERING,
  type,
  groupNumber: 1,
  day,
  startTime,
  endTime,
  room: "H1",
  ...extra,
});

// ---------------------------------------------------------------- viewing
describe("viewing a schedule: who sees what", () => {
  const sched = (workflowStatus, entries = [{ offering: OFFERING, course: "c1", lectureSlot: LEC }]) => ({
    _id: "s1",
    term: "term1",
    scheduleType: "ADVISING",
    workflowStatus,
    entries,
  });
  const mine = (u = users.student) => request(app).get("/api/schedules/me").set(bearer(u));
  const ofStudent = (u, target = users.student) => request(app).get(`/api/students/${target._id}/schedule`).set(bearer(u));

  beforeEach(() => {
    models.SlotGroup.find.mockReturnValue(query([slot(LEC, "LECTURE", "SUNDAY", "08:30", "10:00")]));
  });

  test.each(["NOT_STARTED", "DRAFT", "REOPENED"])("a student cannot see an advising schedule in %s", async (status) => {
    models.Schedule.findOne.mockReturnValue(query(sched(status)));
    const res = await mine();
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("SCHEDULE_NOT_FOUND");
  });

  test.each([
    "READY_FOR_STUDENT_REVIEW",
    "CHANGE_REQUEST_PENDING",
    "PENDING_APPROVAL",
    "AWAITING_PAYMENT_CHOICE",
    "DEFERRED_TO_NEXT_INSTALLMENT",
    "READY_TO_PROCESS",
    "PROCESSED",
    "SCHEDULE_ASSIGNED",
  ])("a student can see their schedule in %s", async (status) => {
    models.Schedule.findOne.mockReturnValue(query(sched(status)));
    expect((await mine()).status).toBe(200);
  });

  test("a student with no schedule gets 404, not a crash", async () => {
    models.Schedule.findOne.mockReturnValue(query(null));
    expect((await mine()).status).toBe(404);
  });

  test("a student's view is scoped by their own id, never a query parameter", async () => {
    models.Schedule.findOne.mockReturnValue(query(sched("PROCESSED")));
    await request(app).get(`/api/schedules/me?student=${users.other._id}`).set(bearer(users.student));
    expect(models.Schedule.findOne).toHaveBeenCalledWith({ student: users.student._id, term: "term1" });
  });

  test("a student cannot use the staff route, for anyone's schedule including their own", async () => {
    expect((await ofStudent(users.student, users.other)).status).toBe(403);
    expect((await ofStudent(users.student)).status).toBe(403);
  });

  test("staff cannot use the student-only /me route", async () => {
    for (const u of [users.advisor, users.coordinator, users.admin]) expect((await mine(u)).status).toBe(403);
  });

  test("unauthenticated requests get 401", async () => {
    expect((await request(app).get("/api/schedules/me")).status).toBe(401);
    expect((await request(app).get(`/api/students/${users.student._id}/schedule`)).status).toBe(401);
  });

  test("an invalid token gets 401", async () => {
    const res = await request(app).get("/api/schedules/me").set({ Authorization: "Bearer junk" });
    expect(res.status).toBe(401);
  });

  test.each(["advisor", "coordinator", "admin"])("%s sees a hidden draft", async (who) => {
    models.Schedule.findOne.mockReturnValue(query(sched("DRAFT")));
    const res = await ofStudent(users[who]);
    expect(res.status).toBe(200);
    expect(res.body.data.workflowStatus).toBe("DRAFT");
  });

  test.each(["advisor", "coordinator", "admin"])("%s sees a reopened draft too", async (who) => {
    models.Schedule.findOne.mockReturnValue(query(sched("REOPENED")));
    expect((await ofStudent(users[who])).status).toBe(200);
  });

  test("staff get 404 when the student has no schedule", async () => {
    models.Schedule.findOne.mockReturnValue(query(null));
    expect((await ofStudent(users.advisor)).status).toBe(404);
  });

  test("malformed student id is 400", async () => {
    const res = await request(app).get("/api/students/not-an-id/schedule").set(bearer(users.advisor));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_STUDENT_ID");
  });

  test("unknown student id is 404", async () => {
    const res = await ofStudent(users.advisor, { _id: GHOST });
    expect(res.body.error.code).toBe("STUDENT_NOT_FOUND");
  });

  test("a staff account id is not a student", async () => {
    const res = await ofStudent(users.advisor, users.coordinator);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("STUDENT_NOT_FOUND");
  });

  test("an inactive account is rejected at authentication", async () => {
    users.student.isActive = false;
    expect((await mine()).status).toBe(403);
  });
});

describe("the weekly calendar", () => {
  const view = async (entries, slots) => {
    models.Schedule.findOne.mockReturnValue(
      query({
        _id: "s1",
        term: "term1",
        scheduleType: "STANDARD",
        workflowStatus: "SCHEDULE_ASSIGNED",
        groupNumber: 3,
        entries,
      }),
    );
    models.SlotGroup.find.mockReturnValue(query(slots));
    return request(app).get("/api/schedules/me").set(bearer(users.student));
  };

  test("an empty schedule has every day off", async () => {
    const res = await view([], []);
    expect(res.status).toBe(200);
    expect(res.body.data.daysOff).toEqual(["SATURDAY", "SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY"]);
    expect(res.body.data.courses).toEqual([]);
  });

  test("shows lecture, tutorial and lab with code, name, times and room", async () => {
    const res = await view(
      [{ offering: OFFERING, course: "c1", lectureSlot: LEC, tutorialSlot: TUT, labSlot: LAB }],
      [
        slot(LEC, "LECTURE", "SUNDAY", "08:30", "10:00", { room: "L1" }),
        slot(TUT, "TUTORIAL", "TUESDAY", "10:15", "11:45", { room: "T1" }),
        slot(LAB, "LAB", "THURSDAY", "12:00", "13:30", { room: "B1" }),
      ],
    );
    const { week, daysOff, courses, groupNumber } = res.body.data;
    expect(week.SUNDAY[0]).toMatchObject({
      courseCode: "CSEN 501",
      courseName: "Databases",
      type: "LECTURE",
      startTime: "08:30",
      endTime: "10:00",
      room: "L1",
    });
    expect(week.TUESDAY[0]).toMatchObject({ type: "TUTORIAL", room: "T1" });
    expect(week.THURSDAY[0]).toMatchObject({ type: "LAB", room: "B1" });
    expect(daysOff).toEqual(["SATURDAY", "MONDAY", "WEDNESDAY"]);
    expect(groupNumber).toBe(3);
    expect(courses[0]).toMatchObject({ lecture: { type: "LECTURE" }, tutorial: { type: "TUTORIAL" }, lab: { type: "LAB" } });
  });

  test("sessions in a day are ordered by start time", async () => {
    const res = await view(
      [{ offering: OFFERING, course: "c1", lectureSlot: LEC, tutorialSlot: TUT }],
      [slot(LEC, "LECTURE", "SUNDAY", "13:30", "15:00"), slot(TUT, "TUTORIAL", "SUNDAY", "08:30", "10:00")],
    );
    expect(res.body.data.week.SUNDAY.map((s) => s.type)).toEqual(["TUTORIAL", "LECTURE"]);
  });

  test("a course with an unassigned tutorial shows null for it", async () => {
    const res = await view(
      [{ offering: OFFERING, course: "c1", lectureSlot: LEC }],
      [slot(LEC, "LECTURE", "SUNDAY", "08:30", "10:00")],
    );
    expect(res.body.data.courses[0].tutorial).toBeNull();
    expect(res.body.data.courses[0].lab).toBeNull();
  });

  test("a slot id that no longer exists is skipped rather than crashing", async () => {
    const res = await view([{ offering: OFFERING, course: "c1", lectureSlot: LEC }], []);
    expect(res.status).toBe(200);
    expect(res.body.data.courses[0].lecture).toBeNull();
    expect(res.body.data.daysOff).toHaveLength(6);
  });

  test("two sessions on the same day are both listed and the day is not a day off", async () => {
    const res = await view(
      [{ offering: OFFERING, course: "c1", lectureSlot: LEC, labSlot: LAB }],
      [slot(LEC, "LECTURE", "MONDAY", "08:30", "10:00"), slot(LAB, "LAB", "MONDAY", "10:15", "11:45")],
    );
    expect(res.body.data.week.MONDAY).toHaveLength(2);
    expect(res.body.data.daysOff).not.toContain("MONDAY");
  });
});

// ---------------------------------------------------------------- marking ready
describe("POST /students/:id/schedule/ready", () => {
  const draft = (
    status = "DRAFT",
    entries = [{ offering: OFFERING, course: "c1", lectureSlot: LEC, tutorialSlot: TUT }],
    type = "ADVISING",
  ) => {
    const d = { _id: "s1", student: users.student._id, scheduleType: type, workflowStatus: status, entries };
    d.set = jest.fn((p) => Object.assign(d, p));
    d.save = jest.fn().mockResolvedValue(d);
    return d;
  };
  const offered = [slot(LEC, "LECTURE", "SUNDAY", "08:30", "10:00"), slot(TUT, "TUTORIAL", "MONDAY", "08:30", "10:00")];
  const mark = (u = users.advisor, target = users.student._id) =>
    request(app).post(`/api/students/${target}/schedule/ready`).set(bearer(u));

  test.each(["student", "admin", "other"])("%s may not mark a draft ready", async (who) => {
    expect((await mark(users[who])).status).toBe(403);
  });

  test("unauthenticated is 401", async () => {
    expect((await request(app).post(`/api/students/${users.student._id}/schedule/ready`)).status).toBe(401);
  });

  test("malformed id is 400", async () => {
    expect((await mark(users.advisor, "zzz")).body.error.code).toBe("INVALID_STUDENT_ID");
  });

  test("no schedule at all is 404", async () => {
    models.Schedule.findOne.mockReturnValue(query(null));
    expect((await mark()).status).toBe(404);
  });

  test("a standard (normal-student) schedule cannot be marked", async () => {
    models.Schedule.findOne.mockReturnValue(query(draft("SCHEDULE_ASSIGNED", undefined, "STANDARD")));
    expect((await mark()).status).toBe(404);
  });

  test.each(["NOT_STARTED", "READY_FOR_STUDENT_REVIEW", "PENDING_APPROVAL", "PROCESSED"])(
    "a %s schedule is refused with 409",
    async (status) => {
      const d = draft(status);
      models.Schedule.findOne.mockReturnValue(query(d));
      const res = await mark();
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("INVALID_WORKFLOW_STATE");
      expect(d.save).not.toHaveBeenCalled();
    },
  );

  test("a draft with no courses is incomplete", async () => {
    const d = draft("DRAFT", []);
    models.Schedule.findOne.mockReturnValue(query(d));
    const res = await mark();
    expect(res.body.error.code).toBe("DRAFT_INCOMPLETE");
    expect(d.save).not.toHaveBeenCalled();
  });

  test("a missing lecture blocks it", async () => {
    models.Schedule.findOne.mockReturnValue(query(draft("DRAFT", [{ offering: OFFERING, course: "c1", tutorialSlot: TUT }])));
    models.SlotGroup.find.mockReturnValue(query(offered));
    const res = await mark();
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/lecture/);
  });

  test("a missing lab blocks it when the offering has a lab", async () => {
    models.Schedule.findOne.mockReturnValue(query(draft()));
    models.SlotGroup.find.mockReturnValue(query([...offered, slot(LAB, "LAB", "TUESDAY", "08:30", "10:00")]));
    const res = await mark();
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/lab/);
  });

  test("a course with no tutorial or lab offered needs only its lecture", async () => {
    models.Schedule.findOne.mockReturnValue(query(draft("DRAFT", [{ offering: OFFERING, course: "c1", lectureSlot: LEC }])));
    models.SlotGroup.find.mockReturnValue(query([offered[0]]));
    expect((await mark()).status).toBe(200);
  });

  test("a time clash blocks it", async () => {
    models.Schedule.findOne.mockReturnValue(query(draft()));
    models.SlotGroup.find.mockReturnValue(query([offered[0], slot(TUT, "TUTORIAL", "SUNDAY", "09:00", "10:30")]));
    const res = await mark();
    expect(res.body.error.code).toBe("DRAFT_INCOMPLETE");
    expect(res.body.error.message).toMatch(/overlap/);
  });

  test("back-to-back slots do not clash", async () => {
    models.Schedule.findOne.mockReturnValue(query(draft()));
    models.SlotGroup.find.mockReturnValue(query([offered[0], slot(TUT, "TUTORIAL", "SUNDAY", "10:00", "11:30")]));
    expect((await mark()).status).toBe(200);
  });

  test("the same time on different days does not clash", async () => {
    models.Schedule.findOne.mockReturnValue(query(draft()));
    models.SlotGroup.find.mockReturnValue(query(offered));
    expect((await mark()).status).toBe(200);
  });

  test("a clash only counts slots that are assigned, not merely offered", async () => {
    models.Schedule.findOne.mockReturnValue(query(draft()));
    models.SlotGroup.find.mockReturnValue(query([...offered, slot(id(50), "TUTORIAL", "SUNDAY", "09:00", "10:30")]));
    expect((await mark()).status).toBe(200);
  });

  test.each(["DRAFT", "REOPENED"])("a complete %s becomes ready, stamped and logged", async (status) => {
    const d = draft(status);
    models.Schedule.findOne.mockReturnValue(query(d));
    models.SlotGroup.find.mockReturnValue(query(offered));
    expect((await mark(users.coordinator)).status).toBe(200);
    expect(models.Schedule.updateOne).toHaveBeenCalledWith(
      { _id: "s1", workflowStatus: status },
      { $set: expect.objectContaining({ workflowStatus: "READY_FOR_STUDENT_REVIEW", readyForReviewBy: users.coordinator._id }) },
    );
    expect(models.ActivityLog.create).toHaveBeenCalledWith(
      expect.objectContaining({ action: "WORKFLOW_STATUS_CHANGED", details: { to: "READY_FOR_STUDENT_REVIEW" } }),
    );
  });

  test("a concurrent status change makes it a 409 and logs nothing", async () => {
    models.Schedule.findOne.mockReturnValue(query(draft()));
    models.SlotGroup.find.mockReturnValue(query(offered));
    models.Schedule.updateOne.mockResolvedValue({ modifiedCount: 0 });
    const res = await mark();
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("SCHEDULE_CONFLICT");
    expect(models.ActivityLog.create).not.toHaveBeenCalled();
  });

  test("a failing audit log does not undo or fail the change", async () => {
    models.Schedule.findOne.mockReturnValue(query(draft()));
    models.SlotGroup.find.mockReturnValue(query(offered));
    models.ActivityLog.create.mockRejectedValue(new Error("log down"));
    expect((await mark()).status).toBe(200);
  });

  test("a reopened draft is hidden from the student again", async () => {
    models.Schedule.findOne.mockReturnValue(query(draft("REOPENED")));
    expect((await request(app).get("/api/schedules/me").set(bearer(users.student))).status).toBe(404);
  });
});

// ---------------------------------------------------------------- assignment
describe("PUT /students/:id/standard-schedule", () => {
  const normal = { studentType: "NORMAL", major: "CS", currentSemester: 5 };
  const template = (over = {}) => ({
    _id: TEMPLATE,
    publicationStatus: "PUBLISHED",
    groupSchedule: GROUP,
    entries: [{ offering: OFFERING, course: "c1", lectureSlot: LEC, tutorialSlot: TUT }],
    ...over,
  });
  const assign = (templateId = TEMPLATE, target = users.student._id, u = users.coordinator) =>
    request(app).put(`/api/students/${target}/standard-schedule`).set(bearer(u)).send({ templateId });

  beforeEach(() => {
    users.student.studentProfile = normal;
    models.ScheduleTemplate.findOne.mockResolvedValue(template());
    models.GroupSchedule.findById.mockResolvedValue({ major: "CS", semester: 5, groupNumber: 2 });
    models.Schedule.findOne.mockResolvedValue(null);
    models.SlotGroup.updateOne.mockResolvedValue({ modifiedCount: 1 });
    models.SlotGroup.updateMany.mockResolvedValue({});
  });

  test.each(["advisor", "admin", "student", "other"])("%s may not assign", async (who) => {
    expect((await assign(TEMPLATE, users.student._id, users[who])).status).toBe(403);
  });

  test("unauthenticated is 401", async () => {
    const res = await request(app).put(`/api/students/${users.student._id}/standard-schedule`).send({ templateId: TEMPLATE });
    expect(res.status).toBe(401);
  });

  test.each([{}, { templateId: 5 }, { templateId: "" }, { templateId: null }])("bad body %j is a validation error", async (body) => {
    const res = await request(app)
      .put(`/api/students/${users.student._id}/standard-schedule`)
      .set(bearer(users.coordinator))
      .send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  test("malformed student id is 400", async () => {
    expect((await assign(TEMPLATE, "xyz")).body.error.code).toBe("INVALID_STUDENT_ID");
  });

  test("unknown student is 404", async () => {
    expect((await assign(TEMPLATE, GHOST)).body.error.code).toBe("STUDENT_NOT_FOUND");
  });

  test("a non-student account is 404", async () => {
    expect((await assign(TEMPLATE, users.advisor._id)).body.error.code).toBe("STUDENT_NOT_FOUND");
  });

  test("an inactive student is refused", async () => {
    const target = { ...users.other, _id: id(7), isActive: false, studentProfile: normal };
    const all = Object.values(users);
    models.User.findById.mockImplementation((i) => query(String(i) === target._id ? target : (all.find((u) => u._id === String(i)) ?? null)));
    const res = await assign(TEMPLATE, target._id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("STUDENT_INACTIVE");
  });

  test("an advising student is refused", async () => {
    users.student.studentProfile = { ...normal, studentType: "ADVISING" };
    expect((await assign()).body.error.code).toBe("NOT_A_NORMAL_STUDENT");
  });

  test("a template not found in the current term is 404", async () => {
    models.ScheduleTemplate.findOne.mockResolvedValue(null);
    expect((await assign()).body.error.code).toBe("TEMPLATE_NOT_FOUND");
    expect(models.ScheduleTemplate.findOne).toHaveBeenCalledWith({ _id: TEMPLATE, term: "term1" });
  });

  test("an unpublished template is refused", async () => {
    models.ScheduleTemplate.findOne.mockResolvedValue(template({ publicationStatus: "UNPUBLISHED" }));
    const res = await assign();
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("TEMPLATE_NOT_PUBLISHED");
  });

  test("a template whose group was deleted is 404, not a 500", async () => {
    models.GroupSchedule.findById.mockResolvedValue(null);
    const res = await assign();
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("GROUP_NOT_FOUND");
  });

  test.each([
    ["major", { major: "DMET", semester: 5, groupNumber: 1 }],
    ["semester", { major: "CS", semester: 6, groupNumber: 1 }],
  ])("a different %s is refused", async (_, group) => {
    models.GroupSchedule.findById.mockResolvedValue(group);
    const res = await assign();
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("TEMPLATE_MISMATCH");
    expect(models.SlotGroup.updateOne).not.toHaveBeenCalled();
  });

  test("a first assignment copies the template, takes one seat per slot and logs it", async () => {
    const res = await assign();
    expect(res.status).toBe(200);
    expect(models.SlotGroup.updateOne).toHaveBeenCalledTimes(2);
    const [created] = models.Schedule.mock.instances;
    expect(created.set).toHaveBeenCalledWith(
      expect.objectContaining({
        scheduleType: "STANDARD",
        template: TEMPLATE,
        groupNumber: 2,
        workflowStatus: "SCHEDULE_ASSIGNED",
        entries: template().entries,
      }),
    );
    expect(created.save).toHaveBeenCalled();
    expect(models.ActivityLog.create).toHaveBeenCalledWith(
      expect.objectContaining({ action: "TEMPLATE_ASSIGNED", details: { fromGroup: null, toGroup: 2, template: TEMPLATE } }),
    );
  });

  test("assigning the same template again is a no-op", async () => {
    models.Schedule.findOne.mockResolvedValue({ template: TEMPLATE, entries: template().entries });
    expect((await assign()).status).toBe(200);
    expect(models.SlotGroup.updateOne).not.toHaveBeenCalled();
    expect(models.SlotGroup.updateMany).not.toHaveBeenCalled();
    expect(models.ActivityLog.create).not.toHaveBeenCalled();
  });

  test("reassigning releases only slots no longer used and takes only new ones", async () => {
    const existing = {
      template: id(30),
      groupNumber: 1,
      entries: [{ offering: OFFERING, lectureSlot: LEC, tutorialSlot: id(31) }],
      set: jest.fn(),
      save: jest.fn().mockResolvedValue(),
    };
    models.Schedule.findOne.mockResolvedValue(existing);
    expect((await assign()).status).toBe(200);
    expect(models.SlotGroup.updateOne).toHaveBeenCalledTimes(1);
    expect(models.SlotGroup.updateOne.mock.calls[0][0]._id).toBe(TUT);
    expect(models.SlotGroup.updateMany.mock.calls[0][0]._id.$in).toEqual([id(31)]);
    expect(models.ActivityLog.create).toHaveBeenCalledWith(
      expect.objectContaining({ details: expect.objectContaining({ fromGroup: 1, toGroup: 2 }) }),
    );
    expect(existing.set).toHaveBeenCalledWith(expect.objectContaining({ template: TEMPLATE, workflowStatus: "SCHEDULE_ASSIGNED" }));
    expect(models.Schedule).not.toHaveBeenCalled();
  });

  test("a full slot rolls back the seats already taken and saves nothing", async () => {
    models.SlotGroup.updateOne.mockResolvedValueOnce({ modifiedCount: 1 }).mockResolvedValueOnce({ modifiedCount: 0 });
    const res = await assign();
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("SLOT_FULL");
    expect(models.SlotGroup.updateMany).toHaveBeenCalledWith(expect.objectContaining({ _id: { $in: [LEC] } }), {
      $inc: { assignedCount: -1 },
    });
    expect(models.Schedule).not.toHaveBeenCalled();
    expect(models.ActivityLog.create).not.toHaveBeenCalled();
  });

  test("when the very first slot is full nothing is released", async () => {
    models.SlotGroup.updateOne.mockResolvedValue({ modifiedCount: 0 });
    expect((await assign()).body.error.code).toBe("SLOT_FULL");
    expect(models.SlotGroup.updateMany).not.toHaveBeenCalled();
  });

  test("a full slot during reassignment leaves the old schedule's seats alone", async () => {
    models.Schedule.findOne.mockResolvedValue({ template: id(30), entries: [{ lectureSlot: id(31) }], set: jest.fn(), save: jest.fn() });
    models.SlotGroup.updateOne.mockResolvedValue({ modifiedCount: 0 });
    expect((await assign()).body.error.code).toBe("SLOT_FULL");
    const released = models.SlotGroup.updateMany.mock.calls.flatMap((c) => c[0]._id.$in);
    expect(released).not.toContain(id(31));
  });

  test.each([
    ["a duplicate-key race", { code: 11000 }],
    ["a stale version", { name: "VersionError" }],
  ])("%s on save is a 409 and gives the seats back", async (_, err) => {
    models.Schedule.mockImplementation(function Schedule() {
      this.set = jest.fn();
      this.save = jest.fn().mockRejectedValue(err);
    });
    const res = await assign();
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("SCHEDULE_CONFLICT");
    expect(models.SlotGroup.updateMany.mock.calls[0][0]._id.$in).toEqual([LEC, TUT]);
    expect(models.ActivityLog.create).not.toHaveBeenCalled();
  });

  test("any other save failure also gives the seats back", async () => {
    models.Schedule.mockImplementation(function Schedule() {
      this.set = jest.fn();
      this.save = jest.fn().mockRejectedValue(new Error("db down"));
    });
    expect((await assign()).status).toBe(500);
    expect(models.SlotGroup.updateMany.mock.calls[0][0]._id.$in).toEqual([LEC, TUT]);
  });

  test("a failed reassignment save releases the new seats and keeps the old ones", async () => {
    models.Schedule.findOne.mockResolvedValue({
      template: id(30),
      entries: [{ lectureSlot: LEC, tutorialSlot: id(31) }],
      set: jest.fn(),
      save: jest.fn().mockRejectedValue(new Error("db down")),
    });
    expect((await assign()).status).toBe(500);
    expect(models.SlotGroup.updateMany).toHaveBeenCalledTimes(1);
    expect(models.SlotGroup.updateMany.mock.calls[0][0]._id.$in).toEqual([TUT]);
  });

  test("a failing audit log does not fail a completed assignment", async () => {
    models.ActivityLog.create.mockRejectedValue(new Error("log down"));
    expect((await assign()).status).toBe(200);
  });

  test("a lecture-only template assigns fine", async () => {
    models.ScheduleTemplate.findOne.mockResolvedValue(template({ entries: [{ offering: OFFERING, course: "c1", lectureSlot: LEC }] }));
    expect((await assign()).status).toBe(200);
    expect(models.SlotGroup.updateOne).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------- group schedules
describe("group schedules", () => {
  const body = (over = {}) => ({
    major: "CS",
    semester: 5,
    groupNumber: 1,
    entries: [{ offering: OFFERING, lectureSlot: LEC }],
    ...over,
  });
  const post = (b, u = users.coordinator) => request(app).post("/api/group-schedules").set(bearer(u)).send(b);
  const group = { _id: GROUP, term: "term1", entries: [{ offering: OFFERING, lectureSlot: LEC }] };

  beforeEach(() => {
    models.CourseOffering.find.mockReturnValue(query([{ _id: OFFERING, course: "c1" }]));
    models.SlotGroup.find.mockReturnValue(query([slot(LEC, "LECTURE", "SUNDAY", "08:30", "10:00")]));
    models.GroupSchedule.create.mockImplementation(async (d) => d);
    models.GroupSchedule.findOne.mockResolvedValue({
      ...group,
      set: jest.fn(),
      save: jest.fn(async function () {
        return this;
      }),
      toObject: () => group,
    });
    models.ScheduleTemplate.exists.mockResolvedValue(null);
  });

  test.each(["advisor", "admin", "student"])("%s is forbidden from every group endpoint", async (who) => {
    const u = bearer(users[who]);
    expect((await request(app).get("/api/group-schedules").set(u)).status).toBe(403);
    expect((await request(app).post("/api/group-schedules").set(u).send(body())).status).toBe(403);
    expect((await request(app).get(`/api/group-schedules/${GROUP}`).set(u)).status).toBe(403);
    expect((await request(app).patch(`/api/group-schedules/${GROUP}`).set(u).send({ groupNumber: 2 })).status).toBe(403);
  });

  test("unauthenticated is 401", async () => {
    expect((await request(app).get("/api/group-schedules")).status).toBe(401);
  });

  test("creates a group for a major, semester and group number", async () => {
    const res = await post(body());
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ major: "CS", semester: 5, groupNumber: 1, term: "term1", createdBy: users.coordinator._id });
    expect(res.body.data.entries[0]).toMatchObject({ offering: OFFERING, course: "c1", lectureSlot: LEC });
  });

  test.each([
    ["missing major", { major: undefined }],
    ["unknown major", { major: "XYZ" }],
    ["semester 0", { semester: 0 }],
    ["semester 11", { semester: 11 }],
    ["fractional semester", { semester: 2.5 }],
    ["string semester", { semester: "5" }],
    ["group number 0", { groupNumber: 0 }],
    ["negative group number", { groupNumber: -1 }],
    ["fractional group number", { groupNumber: 1.5 }],
    ["no entries", { entries: [] }],
    ["entries not a list", { entries: "x" }],
    ["entry without offering", { entries: [{ lectureSlot: LEC }] }],
    ["entry with bad offering id", { entries: [{ offering: "nope" }] }],
    ["entry with bad lecture id", { entries: [{ offering: OFFERING, lectureSlot: "nope" }] }],
    ["entry with tutorial slot", { entries: [{ offering: OFFERING, tutorialSlot: TUT }] }],
    ["entry with lab slot", { entries: [{ offering: OFFERING, labSlot: LAB }] }],
    ["entry with unknown field", { entries: [{ offering: OFFERING, lectureSlot: LEC, extra: 1 }] }],
  ])("rejects %s", async (_, over) => {
    const res = await post(body(over));
    expect(res.status).toBe(400);
    expect(models.GroupSchedule.create).not.toHaveBeenCalled();
  });

  test("semesters 1 and 10 are the accepted bounds", async () => {
    expect((await post(body({ semester: 1 }))).status).toBe(201);
    expect((await post(body({ semester: 10 }))).status).toBe(201);
  });

  test("a group may list a course without choosing its lecture yet", async () => {
    const res = await post(body({ entries: [{ offering: OFFERING }] }));
    expect(res.status).toBe(201);
    expect(res.body.data.entries[0].lectureSlot).toBeUndefined();
  });

  test("the same course twice is rejected", async () => {
    const res = await post(body({ entries: [{ offering: OFFERING }, { offering: OFFERING }] }));
    expect(res.body.error.code).toBe("DUPLICATE_OFFERING");
  });

  test("an offering outside the current term is rejected", async () => {
    models.CourseOffering.find.mockReturnValue(query([]));
    expect((await post(body())).body.error.code).toBe("OFFERING_NOT_FOUND");
  });

  test("a tutorial slot passed as the lecture is rejected", async () => {
    models.SlotGroup.find.mockReturnValue(query([slot(LEC, "TUTORIAL", "SUNDAY", "08:30", "10:00")]));
    expect((await post(body())).body.error.code).toBe("INVALID_SLOT");
  });

  test("a lecture slot of a different offering is rejected", async () => {
    models.SlotGroup.find.mockReturnValue(query([slot(LEC, "LECTURE", "SUNDAY", "08:30", "10:00", { offering: id(77) })]));
    expect((await post(body())).body.error.code).toBe("INVALID_SLOT");
  });

  test("an unknown lecture slot id is rejected", async () => {
    models.SlotGroup.find.mockReturnValue(query([]));
    expect((await post(body())).body.error.code).toBe("INVALID_SLOT");
  });

  const twoLectures = (second) => {
    const OFF2 = id(20);
    const LEC2 = id(21);
    models.CourseOffering.find.mockReturnValue(query([{ _id: OFFERING, course: "c1" }, { _id: OFF2, course: "c2" }]));
    models.SlotGroup.find.mockReturnValue(
      query([slot(LEC, "LECTURE", "SUNDAY", "08:30", "10:00"), slot(LEC2, "LECTURE", "SUNDAY", ...second, { offering: OFF2 })]),
    );
    return [
      { offering: OFFERING, lectureSlot: LEC },
      { offering: OFF2, lectureSlot: LEC2 },
    ];
  };

  test("two overlapping lectures in one group clash", async () => {
    expect((await post(body({ entries: twoLectures(["09:00", "10:30"]) }))).body.error.code).toBe("SLOT_CLASH");
  });

  test("two lectures that merely touch do not clash", async () => {
    expect((await post(body({ entries: twoLectures(["10:00", "11:30"]) }))).status).toBe(201);
  });

  test("a duplicate major/semester/group is a 409", async () => {
    models.GroupSchedule.create.mockRejectedValue({ code: 11000 });
    const res = await post(body());
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("GROUP_EXISTS");
  });

  test("an unexpected database error is not disguised as a duplicate", async () => {
    models.GroupSchedule.create.mockRejectedValue(new Error("boom"));
    expect((await post(body())).status).toBe(500);
  });

  test("get: malformed id 400, unknown id 404", async () => {
    expect((await request(app).get("/api/group-schedules/zzz").set(bearer(users.coordinator))).body.error.code).toBe("INVALID_GROUP_ID");
    models.GroupSchedule.findOne.mockResolvedValue(null);
    expect((await request(app).get(`/api/group-schedules/${GROUP}`).set(bearer(users.coordinator))).body.error.code).toBe("GROUP_NOT_FOUND");
  });

  test("get derives tutorial and lab slots from its templates, without duplicates", async () => {
    models.ScheduleTemplate.find.mockReturnValue(
      query([
        { _id: "t1", templateIdentifier: "T01", publicationStatus: "PUBLISHED", entries: [{ tutorialSlot: TUT, labSlot: LAB }] },
        { _id: "t2", templateIdentifier: "T02", publicationStatus: "UNPUBLISHED", entries: [{ tutorialSlot: TUT }, { labSlot: null }] },
      ]),
    );
    const res = await request(app).get(`/api/group-schedules/${GROUP}`).set(bearer(users.coordinator));
    expect(res.body.data.tutorialSlots).toEqual([TUT]);
    expect(res.body.data.labSlots).toEqual([LAB]);
    expect(res.body.data.templates.map((t) => t.templateIdentifier)).toEqual(["T01", "T02"]);
  });

  test("get on a group with no templates returns empty lists", async () => {
    models.ScheduleTemplate.find.mockReturnValue(query([]));
    const res = await request(app).get(`/api/group-schedules/${GROUP}`).set(bearer(users.coordinator));
    expect(res.body.data).toMatchObject({ templates: [], tutorialSlots: [], labSlots: [] });
  });

  const patch = (b, gid = GROUP) => request(app).patch(`/api/group-schedules/${gid}`).set(bearer(users.coordinator)).send(b);

  test("update: empty body is a validation error", async () => {
    expect((await patch({})).body.error.code).toBe("VALIDATION_ERROR");
  });

  test("update: malformed id 400, unknown group 404", async () => {
    expect((await patch({ groupNumber: 2 }, "zzz")).body.error.code).toBe("INVALID_GROUP_ID");
    models.GroupSchedule.findOne.mockResolvedValue(null);
    expect((await patch({ groupNumber: 2 })).body.error.code).toBe("GROUP_NOT_FOUND");
  });

  test("update: changes fields and stamps updatedBy", async () => {
    const doc = { ...group, set: jest.fn(), save: jest.fn(async () => doc) };
    models.GroupSchedule.findOne.mockResolvedValue(doc);
    expect((await patch({ groupNumber: 4 })).status).toBe(200);
    expect(doc.set).toHaveBeenCalledWith({ groupNumber: 4, updatedBy: users.coordinator._id });
  });

  test("update: entries are re-validated (clash)", async () => {
    expect((await patch({ entries: twoLectures(["08:30", "10:00"]) })).body.error.code).toBe("SLOT_CLASH");
  });

  test("update: a group with templates is locked even for a harmless change", async () => {
    models.ScheduleTemplate.exists.mockResolvedValue({ _id: TEMPLATE });
    const res = await patch({ semester: 6 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("GROUP_HAS_TEMPLATES");
  });

  test("update: moving onto an existing group number is a 409", async () => {
    const doc = { ...group, set: jest.fn(), save: jest.fn().mockRejectedValue({ code: 11000 }) };
    models.GroupSchedule.findOne.mockResolvedValue(doc);
    expect((await patch({ groupNumber: 2 })).body.error.code).toBe("GROUP_EXISTS");
  });

  test("list: filters by major and semester within the current term", async () => {
    models.GroupSchedule.find.mockReturnValue(query([]));
    const res = await request(app).get("/api/group-schedules?major=CS&semester=5").set(bearer(users.coordinator));
    expect(res.status).toBe(200);
    expect(models.GroupSchedule.find).toHaveBeenCalledWith({ term: "term1", major: "CS", semester: 5 });
  });

  test.each(["?major=XYZ", "?semester=0", "?semester=11", "?semester=1.5"])("list rejects %s", async (qs) => {
    expect((await request(app).get(`/api/group-schedules${qs}`).set(bearer(users.coordinator))).status).toBe(400);
  });
});

// ---------------------------------------------------------------- templates
describe("schedule templates", () => {
  const group = { _id: GROUP, term: "term1", entries: [{ offering: OFFERING, lectureSlot: LEC }] };
  const lecture = slot(LEC, "LECTURE", "SUNDAY", "08:30", "10:00");
  const tut = slot(TUT, "TUTORIAL", "MONDAY", "08:30", "10:00");
  const lab = slot(LAB, "LAB", "TUESDAY", "08:30", "10:00");
  const post = (b, u = users.coordinator) =>
    request(app)
      .post("/api/schedule-templates")
      .set(bearer(u))
      .send({ groupSchedule: GROUP, templateIdentifier: "T01", entries: [], ...b });

  beforeEach(() => {
    models.GroupSchedule.findOne.mockResolvedValue(group);
    models.CourseOffering.find.mockReturnValue(query([{ _id: OFFERING, course: "c1" }]));
    models.SlotGroup.find.mockReturnValue(query([lecture, tut, lab]));
    models.ScheduleTemplate.create.mockImplementation(async (d) => d);
  });

  test.each(["advisor", "admin", "student"])("%s is forbidden from every template endpoint", async (who) => {
    const u = bearer(users[who]);
    expect((await request(app).get("/api/schedule-templates").set(u)).status).toBe(403);
    expect((await request(app).get("/api/schedule-templates/options").set(u)).status).toBe(403);
    expect((await request(app).get(`/api/schedule-templates/${TEMPLATE}`).set(u)).status).toBe(403);
    expect((await post({}, users[who])).status).toBe(403);
    expect((await request(app).patch(`/api/schedule-templates/${TEMPLATE}`).set(u).send({ templateIdentifier: "x" })).status).toBe(403);
  });

  test("unauthenticated is 401", async () => {
    expect((await request(app).get("/api/schedule-templates")).status).toBe(401);
  });

  test("a new template starts unpublished and carries both tutorial and lab", async () => {
    const res = await post({ entries: [{ offering: OFFERING, tutorialSlot: TUT, labSlot: LAB }] });
    expect(res.status).toBe(201);
    expect(res.body.data.publicationStatus).toBe("UNPUBLISHED");
    expect(res.body.data.entries[0]).toMatchObject({ lectureSlot: LEC, tutorialSlot: TUT, labSlot: LAB });
  });

  test("a template with no picks is valid and still copies the lectures", async () => {
    const res = await post({});
    expect(res.status).toBe(201);
    expect(res.body.data.entries).toEqual([{ offering: OFFERING, course: "c1", lectureSlot: LEC }]);
  });

  test("entries may be omitted entirely", async () => {
    const res = await request(app)
      .post("/api/schedule-templates")
      .set(bearer(users.coordinator))
      .send({ groupSchedule: GROUP, templateIdentifier: "T09" });
    expect(res.status).toBe(201);
  });

  test("can be created already published", async () => {
    expect((await post({ publicationStatus: "PUBLISHED" })).body.data.publicationStatus).toBe("PUBLISHED");
  });

  test.each([
    ["missing group", { groupSchedule: undefined }],
    ["malformed group id", { groupSchedule: "x" }],
    ["missing identifier", { templateIdentifier: undefined }],
    ["blank identifier", { templateIdentifier: "   " }],
    ["31-char identifier", { templateIdentifier: "x".repeat(31) }],
    ["numeric identifier", { templateIdentifier: 1 }],
    ["bad publication status", { publicationStatus: "DRAFT" }],
    ["entries not a list", { entries: {} }],
    ["entry with a lecture override", { entries: [{ offering: OFFERING, lectureSlot: LEC }] }],
    ["entry with malformed tutorial id", { entries: [{ offering: OFFERING, tutorialSlot: "x" }] }],
    ["entry with unknown field", { entries: [{ offering: OFFERING, foo: 1 }] }],
  ])("rejects %s", async (_, over) => {
    const res = await post(over);
    expect(res.status).toBe(400);
    expect(models.ScheduleTemplate.create).not.toHaveBeenCalled();
  });

  test("a 30-char identifier is accepted and padding is trimmed", async () => {
    expect((await post({ templateIdentifier: "x".repeat(30) })).status).toBe(201);
    const res = await post({ templateIdentifier: "  T05  " });
    expect(res.body.data.templateIdentifier).toBe("T05");
  });

  test("unknown group 404", async () => {
    models.GroupSchedule.findOne.mockResolvedValue(null);
    expect((await post({})).body.error.code).toBe("GROUP_NOT_FOUND");
  });

  test("the same course picked twice is rejected", async () => {
    const res = await post({ entries: [{ offering: OFFERING }, { offering: OFFERING }] });
    expect(res.body.error.code).toBe("DUPLICATE_OFFERING");
  });

  test("a lab id supplied as the tutorial is rejected", async () => {
    expect((await post({ entries: [{ offering: OFFERING, tutorialSlot: LAB }] })).body.error.code).toBe("INVALID_SLOT");
  });

  test("a tutorial from a different offering is rejected", async () => {
    models.SlotGroup.find.mockReturnValue(query([lecture, { ...tut, offering: id(77) }]));
    expect((await post({ entries: [{ offering: OFFERING, tutorialSlot: TUT }] })).body.error.code).toBe("INVALID_SLOT");
  });

  test("a tutorial and a lab that overlap each other clash", async () => {
    models.SlotGroup.find.mockReturnValue(query([lecture, tut, { ...lab, day: "MONDAY" }]));
    const res = await post({ entries: [{ offering: OFFERING, tutorialSlot: TUT, labSlot: LAB }] });
    expect(res.body.error.code).toBe("SLOT_CLASH");
  });

  test("a lab that overlaps the lecture by one minute clashes", async () => {
    models.SlotGroup.find.mockReturnValue(query([lecture, { ...lab, day: "SUNDAY", startTime: "09:59", endTime: "11:30" }]));
    expect((await post({ entries: [{ offering: OFFERING, labSlot: LAB }] })).body.error.code).toBe("SLOT_CLASH");
  });

  test("a lab starting exactly when the lecture ends does not clash", async () => {
    models.SlotGroup.find.mockReturnValue(query([lecture, { ...lab, day: "SUNDAY", startTime: "10:00", endTime: "11:30" }]));
    expect((await post({ entries: [{ offering: OFFERING, labSlot: LAB }] })).status).toBe(201);
  });

  test("a duplicate identifier within a group is a 409", async () => {
    models.ScheduleTemplate.create.mockRejectedValue({ code: 11000 });
    const res = await post({});
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("TEMPLATE_EXISTS");
  });

  test("other database errors are not reported as duplicates", async () => {
    models.ScheduleTemplate.create.mockRejectedValue(new Error("boom"));
    expect((await post({})).status).toBe(500);
  });

  // update
  const existing = (over = {}) => {
    const t = {
      groupSchedule: GROUP,
      templateIdentifier: "T01",
      publicationStatus: "UNPUBLISHED",
      entries: [{ offering: OFFERING, tutorialSlot: TUT }],
      ...over,
    };
    t.set = jest.fn();
    t.save = jest.fn(async () => t);
    models.ScheduleTemplate.findById.mockResolvedValue(t);
    models.GroupSchedule.findById.mockResolvedValue(group);
    return t;
  };
  const patch = (b, tid = TEMPLATE) => request(app).patch(`/api/schedule-templates/${tid}`).set(bearer(users.coordinator)).send(b);

  test("update: empty body is a validation error", async () => {
    existing();
    expect((await patch({})).body.error.code).toBe("VALIDATION_ERROR");
  });

  test("update: malformed id 400, unknown template 404", async () => {
    expect((await patch({ templateIdentifier: "x" }, "zzz")).body.error.code).toBe("INVALID_TEMPLATE_ID");
    models.ScheduleTemplate.findById.mockResolvedValue(null);
    expect((await patch({ templateIdentifier: "x" })).body.error.code).toBe("TEMPLATE_NOT_FOUND");
  });

  test("update: publishing only touches the status and does not rebuild entries", async () => {
    const t = existing();
    expect((await patch({ publicationStatus: "PUBLISHED" })).status).toBe(200);
    expect(t.set).toHaveBeenCalledWith({ publicationStatus: "PUBLISHED", updatedBy: users.coordinator._id });
    expect(models.SlotGroup.find).not.toHaveBeenCalled();
  });

  test("update: can unpublish", async () => {
    const t = existing({ publicationStatus: "PUBLISHED" });
    await patch({ publicationStatus: "UNPUBLISHED" });
    expect(t.set).toHaveBeenCalledWith(expect.objectContaining({ publicationStatus: "UNPUBLISHED" }));
  });

  test("update: rejects an invalid publication status", async () => {
    existing();
    expect((await patch({ publicationStatus: "MAYBE" })).status).toBe(400);
  });

  test("update: replacing entries re-validates against the group's lectures", async () => {
    const t = existing();
    models.SlotGroup.find.mockReturnValue(query([lecture, { ...tut, day: "SUNDAY", startTime: "09:00" }]));
    const res = await patch({ entries: [{ offering: OFFERING, tutorialSlot: TUT }] });
    expect(res.body.error.code).toBe("SLOT_CLASH");
    expect(t.save).not.toHaveBeenCalled();
  });

  test("update: entries can be cleared to drop all picks", async () => {
    const t = existing();
    expect((await patch({ entries: [] })).status).toBe(200);
    expect(t.set.mock.calls[0][0].entries).toEqual([{ offering: OFFERING, course: "c1", lectureSlot: LEC }]);
  });

  test("update: a course outside the group is rejected", async () => {
    existing();
    expect((await patch({ entries: [{ offering: id(88) }] })).body.error.code).toBe("OFFERING_NOT_IN_GROUP");
  });

  test("update: a template whose own group is gone is 404, not a 500", async () => {
    existing();
    models.GroupSchedule.findById.mockResolvedValue(null);
    const res = await patch({ entries: [] });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("GROUP_NOT_FOUND");
  });

  test("update: renaming to an existing identifier is a 409", async () => {
    const t = existing();
    t.save.mockRejectedValue({ code: 11000 });
    expect((await patch({ templateIdentifier: "T02" })).body.error.code).toBe("TEMPLATE_EXISTS");
  });

  test("update: moving to a group not in the current term is 404", async () => {
    existing({ groupSchedule: id(60) });
    models.GroupSchedule.findOne.mockResolvedValue(null);
    expect((await patch({ groupSchedule: GROUP })).body.error.code).toBe("GROUP_NOT_FOUND");
  });

  test("update: moving drops picks for courses the new group does not have", async () => {
    const t = existing({
      groupSchedule: id(60),
      entries: [
        { offering: id(70), tutorialSlot: id(71) },
        { offering: OFFERING, tutorialSlot: TUT },
      ],
    });
    expect((await patch({ groupSchedule: GROUP })).status).toBe(200);
    expect(t.set.mock.calls[0][0].entries).toEqual([{ offering: OFFERING, course: "c1", lectureSlot: LEC, tutorialSlot: TUT }]);
  });

  test("update: sending the current group id is not treated as a move", async () => {
    const t = existing();
    await patch({ groupSchedule: GROUP, templateIdentifier: "T07" });
    expect(t.set.mock.calls[0][0].entries).toBeUndefined();
  });

  // get / list / options
  test("get: returns the template with its group summary", async () => {
    models.ScheduleTemplate.findById.mockResolvedValue({ toObject: () => ({ _id: TEMPLATE, groupSchedule: GROUP }) });
    models.GroupSchedule.findById.mockReturnValue(query({ major: "CS", semester: 5, groupNumber: 1 }));
    const res = await request(app).get(`/api/schedule-templates/${TEMPLATE}`).set(bearer(users.coordinator));
    expect(res.body.data.group).toMatchObject({ major: "CS", semester: 5 });
  });

  test("get: malformed id 400, unknown 404", async () => {
    expect((await request(app).get("/api/schedule-templates/zzz").set(bearer(users.coordinator))).status).toBe(400);
    models.ScheduleTemplate.findById.mockResolvedValue(null);
    expect((await request(app).get(`/api/schedule-templates/${TEMPLATE}`).set(bearer(users.coordinator))).status).toBe(404);
  });

  test("list: sorts by major, semester, group number, then identifier numerically", async () => {
    const g = (major, semester, groupNumber, n) => ({ _id: `g${n}`, major, semester, groupNumber });
    models.GroupSchedule.find.mockReturnValue(query([g("CS", 5, 1, 1), g("CS", 5, 2, 2), g("CS", 3, 9, 3), g("DMET", 1, 1, 4)]));
    const t = (grp, templateIdentifier) => ({ groupSchedule: grp, templateIdentifier });
    models.ScheduleTemplate.find.mockReturnValue(query([t("g4", "T1"), t("g2", "T1"), t("g1", "T10"), t("g1", "T2"), t("g3", "T1")]));
    const res = await request(app).get("/api/schedule-templates").set(bearer(users.coordinator));
    expect(res.body.data.map((x) => `${x.group.major}${x.group.semester}-${x.group.groupNumber}-${x.templateIdentifier}`)).toEqual([
      "CS3-9-T1",
      "CS5-1-T2",
      "CS5-1-T10",
      "CS5-2-T1",
      "DMET1-1-T1",
    ]);
  });

  test("list: an empty term gives an empty list", async () => {
    models.GroupSchedule.find.mockReturnValue(query([]));
    models.ScheduleTemplate.find.mockReturnValue(query([]));
    const res = await request(app).get("/api/schedule-templates").set(bearer(users.coordinator));
    expect(res.body.data).toEqual([]);
  });

  test("list: filters go to the group query, and a malformed group filter is 400", async () => {
    models.GroupSchedule.find.mockReturnValue(query([]));
    models.ScheduleTemplate.find.mockReturnValue(query([]));
    await request(app).get(`/api/schedule-templates?major=CS&semester=5&groupSchedule=${GROUP}`).set(bearer(users.coordinator));
    expect(models.GroupSchedule.find).toHaveBeenCalledWith({ term: "term1", _id: GROUP, major: "CS", semester: 5 });
    expect((await request(app).get("/api/schedule-templates?groupSchedule=bad").set(bearer(users.coordinator))).status).toBe(400);
  });

  test("the /options route is not shadowed by /:templateId", async () => {
    models.CourseOffering.find.mockReturnValue(query([]));
    const res = await request(app).get("/api/schedule-templates/options").set(bearer(users.coordinator));
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });
});
