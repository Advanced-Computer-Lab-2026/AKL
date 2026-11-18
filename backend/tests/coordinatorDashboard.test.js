/**
 * @file coordinatorDashboard.test.js
 * @description Integration and unit tests for Req 122: Coordinator Pending-Work Dashboard.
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
  ExtraHoursRequest: {
    find: jest.fn(),
  },
  MandatoryRemovalRequest: {
    find: jest.fn(),
  },
  SlotChangeRequest: { find: jest.fn() },
  Notification: {
    create: jest.fn(),
  },
}));

const query = (result) => {
  const q = {
    select: () => q,
    sort: () => q,
    lean: () => Promise.resolve(result),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

const COORDINATOR_OID = "64b0000000000000000000c1";
const ADVISOR_OID = "64b0000000000000000000a1";
const NORMAL_STUDENT_OID = "64b000000000000000000051";
const ADVISING_STUDENT_OID = "64b000000000000000000052";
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
        fullName: "Coordinator Sarah",
        email: "sarah.coordinator@guc.edu.eg",
      });
    }
    if (String(id) === ADVISOR_OID) {
      return query({
        _id: ADVISOR_OID,
        role: "ADVISOR",
        isActive: true,
        fullName: "Dr. Karim Advisor",
        email: "karim.advisor@guc.edu.eg",
        advisorProfile: { advisingStatus: "ACTIVE" },
      });
    }
    if (String(id) === NORMAL_STUDENT_OID) {
      return query({
        _id: NORMAL_STUDENT_OID,
        role: "STUDENT",
        isActive: true,
        fullName: "Ali Normal",
        email: "ali.normal@student.guc.edu.eg",
        studentProfile: { studentType: "NORMAL", studentId: "58-1001" },
      });
    }
    return query(null);
  });

  models.AcademicTerm.findOne.mockReturnValue(
    query({
      _id: TERM_OID,
      season: "WINTER",
      academicYear: "2026/2027",
      isCurrent: true,
      advisingDeadline: new Date("2026-12-15T00:00:00Z"),
    }),
  );

  // Setup students and advisors
  models.User.find.mockImplementation((filter) => {
    if (filter?.role === "STUDENT") {
      return query([
        {
          _id: NORMAL_STUDENT_OID,
          fullName: "Ali Normal",
          email: "ali.normal@student.guc.edu.eg",
          studentProfile: {
            studentType: "NORMAL",
            studentId: "58-1001",
            major: "CS",
            currentSemester: 5,
            gpa: 1.8,
            academicStanding: "GOOD_ACADEMIC_STANDING",
          },
          createdAt: new Date("2026-09-01"),
        },
        {
          _id: ADVISING_STUDENT_OID,
          fullName: "Omar Advising",
          email: "omar.advising@student.guc.edu.eg",
          studentProfile: {
            studentType: "ADVISING",
            studentId: "58-2002",
            major: "DMET",
            currentSemester: 6,
            gpa: 2.9,
            academicStanding: "PROBATION",
            advisingReason: "PROBATION",
            advisorHistory: [
              {
                advisor: ADVISOR_OID,
                assignedAt: new Date("2026-10-01"),
                endedAt: null,
              },
            ],
          },
          createdAt: new Date("2026-09-01"),
        },
      ]);
    }
    if (filter?.role === "ADVISOR") {
      return query([
        {
          _id: ADVISOR_OID,
          fullName: "Dr. Karim Advisor",
          email: "karim.advisor@guc.edu.eg",
          isActive: true,
          removedAt: null,
        },
      ]);
    }
    return query([]);
  });

  // Setup schedules
  const schedules = [
    {
      _id: "64b000000000000000000201",
      student: NORMAL_STUDENT_OID,
      scheduleType: "STANDARD",
      workflowStatus: "SWAP_REQUEST_OPEN",
      statusUpdatedAt: new Date("2026-11-10T12:00:00Z"),
    },
    {
      _id: "64b000000000000000000202",
      student: ADVISING_STUDENT_OID,
      scheduleType: "ADVISING",
      workflowStatus: "READY_FOR_STUDENT_REVIEW",
      financialStatus: null,
      statusUpdatedAt: new Date("2026-11-12T14:00:00Z"),
    },
  ];
  models.Schedule.find.mockImplementation((filter) =>
    query(
      schedules.filter(
        (schedule) =>
          (!filter.scheduleType ||
            schedule.scheduleType === filter.scheduleType) &&
          (!filter.workflowStatus ||
            schedule.workflowStatus === filter.workflowStatus),
      ),
    ),
  );

  models.ExtraHoursRequest.find.mockReturnValue(
    query([
      {
        _id: "64b000000000000000000301",
        student: ADVISING_STUDENT_OID,
        open: true,
        decision: "PENDING",
        createdAt: new Date("2026-11-11T10:00:00Z"),
      },
    ]),
  );

  models.MandatoryRemovalRequest.find.mockReturnValue(query([]));
  models.SlotChangeRequest.find.mockReturnValue(query([]));
});

describe("GET /api/students/pending-work-dashboard (Req 122)", () => {
  it("rejects unauthenticated requests with 401", async () => {
    const res = await request(app).get("/api/students/pending-work-dashboard");
    expect(res.status).toBe(401);
  });

  it("rejects non-coordinator roles with 403", async () => {
    const studentToken = jwt.sign(
      { sub: NORMAL_STUDENT_OID, role: "STUDENT" },
      process.env.JWT_SECRET ||
        "test-jwt-secret-with-minimum-32-characters-for-dev",
    );
    const advisorToken = jwt.sign(
      { sub: ADVISOR_OID, role: "ADVISOR" },
      process.env.JWT_SECRET ||
        "test-jwt-secret-with-minimum-32-characters-for-dev",
    );

    const resStudent = await request(app)
      .get("/api/students/pending-work-dashboard")
      .set("Authorization", `Bearer ${studentToken}`);
    expect(resStudent.status).toBe(403);

    const resAdvisor = await request(app)
      .get("/api/students/pending-work-dashboard")
      .set("Authorization", `Bearer ${advisorToken}`);
    expect(resAdvisor.status).toBe(403);
  });

  it("returns dashboard summary and student worklist for Coordinator", async () => {
    const coordinatorToken = jwt.sign(
      { sub: COORDINATOR_OID, role: "COORDINATOR" },
      process.env.JWT_SECRET ||
        "test-jwt-secret-with-minimum-32-characters-for-dev",
    );

    const res = await request(app)
      .get("/api/students/pending-work-dashboard")
      .set("Authorization", `Bearer ${coordinatorToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const { term, summary, items } = res.body.data;
    expect(term.id).toBe(TERM_OID);
    expect(term.season).toBe("WINTER");

    // Check byStudentType grouping
    expect(summary.byStudentType.NORMAL.total).toBe(1);
    expect(summary.byStudentType.NORMAL.openSwapsCount).toBe(1);
    expect(summary.byStudentType.ADVISING.total).toBe(1);
    expect(summary.byStudentType.ADVISING.lifecyclePipeline.review).toBe(1);
    expect(summary.byStudentType.ADVISING.blockedBy.STUDENT).toBe(1);

    // Check byRequestType grouping
    const extraHoursType = summary.byRequestType.find(
      (r) => r.type === "EXTRA_HOURS",
    );
    expect(extraHoursType).toBeDefined();
    expect(extraHoursType.count).toBe(1);
    expect(extraHoursType.blockingParty).toBe("COORDINATOR");

    // Check byAdvisor grouping
    expect(summary.byAdvisor.length).toBeGreaterThanOrEqual(1);
    const advisorBucket = summary.byAdvisor.find(
      (a) => a.advisorId === ADVISOR_OID,
    );
    expect(advisorBucket).toBeDefined();
    expect(advisorBucket.totalAssignedStudents).toBe(1);
    expect(advisorBucket.openSchedulesCount).toBe(1);

    // Check student items system-derived statuses and blocking steps
    expect(items).toHaveLength(2);

    const normalItem = items.find((i) => i.studentType === "NORMAL");
    expect(normalItem.workflowStatus).toBe("SWAP_REQUEST_OPEN");
    expect(normalItem.blockingStep.by).toBe("STUDENT");
    expect(normalItem.blockingStep.text).toContain("swap");

    const advisingItem = items.find((i) => i.studentType === "ADVISING");
    expect(advisingItem.workflowStatus).toBe("READY_FOR_STUDENT_REVIEW");
    expect(advisingItem.blockingStep.by).toBe("STUDENT");
    expect(advisingItem.pendingRequests).toHaveLength(1);
    expect(advisingItem.pendingRequests[0].type).toBe("EXTRA_HOURS");
  });

  it("filters student items by studentType", async () => {
    const coordinatorToken = jwt.sign(
      { sub: COORDINATOR_OID, role: "COORDINATOR" },
      process.env.JWT_SECRET ||
        "test-jwt-secret-with-minimum-32-characters-for-dev",
    );

    const res = await request(app)
      .get("/api/students/pending-work-dashboard?studentType=ADVISING")
      .set("Authorization", `Bearer ${coordinatorToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].studentType).toBe("ADVISING");
  });

  it("filters student items by search query q", async () => {
    const coordinatorToken = jwt.sign(
      { sub: COORDINATOR_OID, role: "COORDINATOR" },
      process.env.JWT_SECRET ||
        "test-jwt-secret-with-minimum-32-characters-for-dev",
    );

    const res = await request(app)
      .get("/api/students/pending-work-dashboard?q=omar")
      .set("Authorization", `Bearer ${coordinatorToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].fullName).toBe("Omar Advising");
  });
});
