/**
 * @file probationWarning.test.js
 * @description Tests for Req 118 consecutive probation warning email evaluation.
 */

const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: {
    findById: jest.fn(),
    find: jest.fn(),
  },
  AcademicTerm: {
    findById: jest.fn(),
    findOne: jest.fn(),
  },
  EmailLog: {
    create: jest.fn(),
  },
}));

jest.mock("../src/services/email.service", () => ({
  sendMail: jest.fn().mockResolvedValue({ status: "SENT" }),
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
const TERM_OID = "64b000000000000000000100";

let app, models, emailService;

beforeEach(() => {
  jest.isolateModules(() => {
    models = require("../src/models");
    emailService = require("../src/services/email.service");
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

describe("POST /api/students/probation-warnings/run (Req 118)", () => {
  test("increments consecutiveProbationSemesters and sends warning email only when reaching >= 2 consecutive probation semesters", async () => {
    models.AcademicTerm.findOne.mockReturnValue(
      query({
        _id: TERM_OID,
        academicYear: "2026-2027",
        season: "WINTER",
      }),
    );

    const secondSemesterStudent = {
      _id: "64b000000000000000000051",
      fullName: "Ali Mansour",
      email: "ali.mansour@student.guc.edu.eg",
      studentProfile: {
        studentId: "64-10001",
        studentType: "ADVISING",
        academicStanding: "PROBATION",
        gpa: 3.9,
        consecutiveProbationSemesters: 1,
        lastProbationEvaluatedTerm: "64b000000000000000000099",
        lastProbationWarningTerm: null,
      },
      save: jest.fn().mockResolvedValue(undefined),
    };

    const firstSemesterStudent = {
      _id: "64b000000000000000000052",
      fullName: "Laila Hassan",
      email: "laila.hassan@student.guc.edu.eg",
      studentProfile: {
        studentId: "64-10002",
        studentType: "ADVISING",
        academicStanding: "PROBATION",
        gpa: 3.7,
        consecutiveProbationSemesters: 0,
        lastProbationEvaluatedTerm: null,
        lastProbationWarningTerm: null,
      },
      save: jest.fn().mockResolvedValue(undefined),
    };

    const recoveredStudent = {
      _id: "64b000000000000000000053",
      fullName: "Karim Adel",
      email: "karim.adel@student.guc.edu.eg",
      studentProfile: {
        studentId: "64-10003",
        studentType: "ADVISING",
        academicStanding: "GOOD_ACADEMIC_STANDING",
        gpa: 2.1,
        consecutiveProbationSemesters: 1,
        lastProbationEvaluatedTerm: "64b000000000000000000099",
        lastProbationWarningTerm: null,
      },
      save: jest.fn().mockResolvedValue(undefined),
    };

    models.User.find.mockResolvedValue([
      secondSemesterStudent,
      firstSemesterStudent,
      recoveredStudent,
    ]);

    const token = jwt.sign(
      { sub: COORDINATOR_OID, role: "COORDINATOR" },
      process.env.JWT_SECRET,
    );

    const res = await request(app)
      .post("/api/students/probation-warnings/run")
      .set("Authorization", `Bearer ${token}`)
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      termId: TERM_OID,
      evaluatedCount: 3,
      warningsSentCount: 1,
      warnedStudents: [
        {
          id: "64b000000000000000000051",
          studentId: "64-10001",
          email: "ali.mansour@student.guc.edu.eg",
          consecutiveProbationSemesters: 2,
        },
      ],
    });

    expect(secondSemesterStudent.studentProfile.consecutiveProbationSemesters).toBe(2);
    expect(firstSemesterStudent.studentProfile.consecutiveProbationSemesters).toBe(1);
    expect(recoveredStudent.studentProfile.consecutiveProbationSemesters).toBe(0);
    expect(emailService.sendMail).toHaveBeenCalledTimes(1);
    expect(emailService.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        user: secondSemesterStudent,
        template: "PROBATION_TERMINATION_WARNING",
      }),
    );
  });
});
