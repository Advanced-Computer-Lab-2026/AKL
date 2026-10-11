/**
 * @file advisor.test.js
 * @description Tests for advisor management (Req 11, 12, 13).
 */

const { User, ActivityLog, EmailLog } = require("../src/models");
const advisorService = require("../src/services/advisor.service");
const { Role, AdvisingStatus } = require("../src/models/enums");
const { AppError } = require("../src/utils/AppError");

jest.mock("../src/models");
jest.mock("../src/services/email.service");
const { sendMail } = require("../src/services/email.service");

describe("Advisor Service", () => {
  let mockCoordinatorId;
  let mockAdvisorUser;

  beforeEach(() => {
    jest.clearAllMocks();
    mockCoordinatorId = "65a123456789012345678901";
    mockAdvisorUser = {
      _id: "65b987654321098765432109",
      email: "advisor@guc.edu.eg",
      fullName: "Dr. Advisor",
      role: Role.ADVISOR,
      save: jest.fn().mockResolvedValue(true),
    };
  });

  describe("addAdvisor (Req 11)", () => {
    it("should activate an advisor and return their full name", async () => {
      User.findOne.mockResolvedValue(mockAdvisorUser);

      const result = await advisorService.addAdvisor(mockAdvisorUser.email, mockCoordinatorId);

      expect(result).toEqual({ fullName: mockAdvisorUser.fullName });
      expect(mockAdvisorUser.advisorProfile).toEqual({
        advisingStatus: AdvisingStatus.ACTIVE,
        addedAt: expect.any(Date),
        addedBy: mockCoordinatorId,
      });
      expect(ActivityLog.create).toHaveBeenCalledWith(expect.objectContaining({
        action: "ADVISOR_ADDED",
        entityId: mockAdvisorUser._id,
      }));
      expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
        template: "ADVISOR_ADDED",
        user: mockAdvisorUser,
      }));
    });

    it("should throw 404 if advisor not found", async () => {
      User.findOne.mockResolvedValue(null);
      await expect(advisorService.addAdvisor("unknown@guc.edu.eg", mockCoordinatorId))
        .rejects.toThrow(AppError);
    });
  });

  describe("removeAdvisor (Req 12)", () => {
    it("should set advisor status to REMOVED and preserve history", async () => {
      mockAdvisorUser.advisorProfile = { advisingStatus: AdvisingStatus.ACTIVE };
      User.findOne.mockResolvedValue(mockAdvisorUser);

      await advisorService.removeAdvisor(mockAdvisorUser.email, mockCoordinatorId);

      expect(mockAdvisorUser.advisorProfile.advisingStatus).toBe(AdvisingStatus.REMOVED);
      expect(mockAdvisorUser.advisorProfile.removedBy).toBe(mockCoordinatorId);
      expect(ActivityLog.create).toHaveBeenCalledWith(expect.objectContaining({
        action: "ADVISOR_REMOVED",
      }));
      expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
        template: "ADVISOR_REMOVED",
      }));
    });

    it("refuses to remove an advisor who still has students unless forced", async () => {
      mockAdvisorUser.advisorProfile = { advisingStatus: AdvisingStatus.ACTIVE };
      User.findOne.mockResolvedValue(mockAdvisorUser);
      User.countDocuments.mockResolvedValue(2);

      await expect(advisorService.removeAdvisor(mockAdvisorUser.email, mockCoordinatorId)).rejects.toMatchObject({
        code: "ADVISOR_HAS_STUDENTS",
        details: { studentCount: 2 },
      });
      expect(mockAdvisorUser.advisorProfile.advisingStatus).toBe(AdvisingStatus.ACTIVE);
      expect(User.updateMany).not.toHaveBeenCalled();
    });

    it("when forced, ends the students' current assignment and removes the advisor", async () => {
      mockAdvisorUser.advisorProfile = { advisingStatus: AdvisingStatus.ACTIVE };
      User.findOne.mockResolvedValue(mockAdvisorUser);
      User.countDocuments.mockResolvedValue(2);

      await advisorService.removeAdvisor(mockAdvisorUser.email, mockCoordinatorId, { force: true });

      expect(User.updateMany).toHaveBeenCalledTimes(1);
      expect(mockAdvisorUser.advisorProfile.advisingStatus).toBe(AdvisingStatus.REMOVED);
    });

    it("should throw 404 if advisor is not in the advising system", async () => {
      mockAdvisorUser.advisorProfile = null;
      User.findOne.mockResolvedValue(mockAdvisorUser);
      await expect(advisorService.removeAdvisor(mockAdvisorUser.email, mockCoordinatorId))
        .rejects.toThrow(AppError);
    });
  });
});
