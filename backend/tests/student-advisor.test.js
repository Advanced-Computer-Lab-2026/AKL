/**
 * @file student-advisor.test.js
 * @description Tests for student-advisor assignment and viewing (Req 14, 15).
 */

const { User, ActivityLog } = require("../src/models");
const studentService = require("../src/services/student.service");
const { Role } = require("../src/models/enums");
const { AppError } = require("../src/utils/AppError");

jest.mock("../src/models");
jest.mock("../src/services/notification.service", () => ({ notifyAdvisor: jest.fn() }));

describe("Student Advisor Assignment", () => {
  let mockCoordinatorId;
  let mockStudent;
  let mockAdvisor;

  beforeEach(() => {
    jest.clearAllMocks();
    mockCoordinatorId = "65a123456789012345678901";
    mockStudent = {
      _id: "65c111222333444555666777",
      role: Role.STUDENT,
      studentProfile: {
        advisorHistory: [
          { advisor: "65d000000000000000000001", assignedAt: new Date(), assignedBy: mockCoordinatorId, endedAt: null },
        ],
      },
      save: jest.fn().mockResolvedValue(true),
    };
    mockAdvisor = {
      _id: "65d111111111111111111111",
      email: "new-advisor@guc.edu.eg",
      advisorProfile: { advisingStatus: "ACTIVE" },
    };
  });

  describe("assignAdvisor (Req 14)", () => {
    it("should close current assignment and add new advisor", async () => {
      User.findOne.mockResolvedValue(mockAdvisor);
      User.findById.mockResolvedValue(mockStudent);

      await studentService.assignAdvisor(mockStudent._id, mockAdvisor.email, mockCoordinatorId);

      const history = mockStudent.studentProfile.advisorHistory;
      expect(history[0].endedAt).toBeInstanceOf(Date);
      expect(history[0].endedBy).toBe(mockCoordinatorId);
      expect(history[1].advisor).toBe(mockAdvisor._id);
      expect(history[1].assignedBy).toBe(mockCoordinatorId);
      expect(ActivityLog.create).toHaveBeenCalledWith(expect.objectContaining({
        action: "ADVISOR_ASSIGNED",
        entityId: mockStudent._id,
      }));
    });

    it("should throw 404 if advisor is not active", async () => {
      mockAdvisor.advisorProfile.advisingStatus = "REMOVED";
      User.findOne.mockResolvedValue(null); // advisorService.assignAdvisor checks for ACTIVE status
      User.findById.mockResolvedValue(mockStudent);

      await expect(studentService.assignAdvisor(mockStudent._id, mockAdvisor.email, mockCoordinatorId))
        .rejects.toThrow(AppError);
    });
  });
});
