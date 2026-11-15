/**
 * @file advisingReminder.test.js
 * @description Tests for Req 121 advising deadline reminders for Advisors and Coordinators.
 */

const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: {
    findById: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
  },
  AcademicTerm: {
    findById: jest.fn(),
    findOne: jest.fn(),
  },
  Schedule: {
    find: jest.fn(),
  },
  Notification: {
    create: jest.fn(),
  },
}));

const query = (result) => {
  const q = {
    select: () => q,
    sort: () => q,
    session: () => q,
    lean: () => Promise.resolve(result),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

const COORDINATOR_OID = "64b0000000000000000000c1";
const ADVISOR_1_OID = "64b0000000000000000000a1";
const ADVISOR_2_OID = "64b0000000000000000000a2";
const STUDENT_1_OID = "64b000000000000000000051";
const STUDENT_2_OID = "64b000000000000000000052";
const TERM_OID = "64b000000000000000000100";

let app, models;

beforeEach(() => {
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });

  models.User.findById.mockImplementation((id) => {
    if (String(id) === COORDINATOR_OID) {
      return query({
        _id: COORDINATOR_OID,
        role: "COORDINATOR",
        isActive: true,
        fullName: "Mona Coordinator",
        email: "mona@guc.edu.eg",
      });
    }
    return query(null);
  });
});

describe("POST /api/advising-students/deadline-reminders/run (Req 121)", () => {
  test("sends deduplicated reminders to Advisors with open assigned schedules and Coordinators within the deadline window", async () => {
    const soonDeadline = new Date(Date.now() + 24 * 60 * 60 * 1000);
    models.AcademicTerm.findOne.mockReturnValue(
      query({
        _id: TERM_OID,
        academicYear: "2026-2027",
        season: "WINTER",
        advisingDeadline: soonDeadline,
      }),
    );

    models.User.find.mockImplementation((filter) => {
      if (filter.role === "STUDENT") {
        return query([
          {
            _id: STUDENT_1_OID,
            fullName: "Ali Mansour",
            studentProfile: {
              studentId: "64-10001",
              advisorHistory: [{ advisor: ADVISOR_1_OID, endedAt: null }],
            },
          },
          {
            _id: STUDENT_2_OID,
            fullName: "Laila Hassan",
            studentProfile: {
              studentId: "64-10002",
              advisorHistory: [{ advisor: ADVISOR_2_OID, endedAt: null }],
            },
          },
        ]);
      }
      if (filter.role === "COORDINATOR") {
        return query([{ _id: COORDINATOR_OID }]);
      }
      return query([]);
    });

    // Student 1 has DRAFT (open); Student 2 has PROCESSED (closed)
    models.Schedule.find.mockReturnValue(
      query([
        { student: STUDENT_1_OID, workflowStatus: "DRAFT" },
        { student: STUDENT_2_OID, workflowStatus: "PROCESSED" },
      ]),
    );

    models.User.findOne.mockReturnValue(
      query({
        _id: ADVISOR_1_OID,
        role: "ADVISOR",
        isActive: true,
        advisorProfile: { advisingStatus: "ACTIVE" },
      }),
    );

    models.Notification.create.mockImplementation(async (doc) => ({
      _id: "64b000000000000000000999",
      ...doc,
    }));

    const token = jwt.sign(
      { sub: COORDINATOR_OID, role: "COORDINATOR" },
      process.env.JWT_SECRET,
    );

    const res = await request(app)
      .post("/api/advising-students/deadline-reminders/run")
      .set("Authorization", `Bearer ${token}`)
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      termId: TERM_OID,
      openSchedulesCount: 1,
      sentAdvisors: 1,
      sentCoordinators: 1,
      skippedReason: null,
    });
    expect(models.Notification.create).toHaveBeenCalledTimes(2);
    expect(models.Notification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient: ADVISOR_1_OID,
        type: "ADVISING_DEADLINE_REMINDER",
        dedupeKey: expect.stringContaining(
          `ADVISING_DEADLINE_REMINDER:ADVISOR:${ADVISOR_1_OID}:${TERM_OID}:`,
        ),
      }),
    );
  });

  test("skips sending when deadline is outside the reminder window and forceWindow is false", async () => {
    const distantDeadline = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    models.AcademicTerm.findOne.mockReturnValue(
      query({
        _id: TERM_OID,
        academicYear: "2026-2027",
        season: "WINTER",
        advisingDeadline: distantDeadline,
      }),
    );

    const token = jwt.sign(
      { sub: COORDINATOR_OID, role: "COORDINATOR" },
      process.env.JWT_SECRET,
    );

    const res = await request(app)
      .post("/api/advising-students/deadline-reminders/run")
      .set("Authorization", `Bearer ${token}`)
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.data.skippedReason).toBe("OUTSIDE_REMINDER_WINDOW");
    expect(models.Notification.create).not.toHaveBeenCalled();
  });
});
