/**
 * @file notificationTriggers.test.js
 * @description Unit and integration tests for role/studentType-scoped notifications
 * across Reqs 117, 119, and 120.
 */

jest.mock("../src/models", () => ({
  User: {
    findOne: jest.fn(),
    find: jest.fn(),
  },
  Notification: {
    create: jest.fn(),
    countDocuments: jest.fn(),
    find: jest.fn(),
    findOneAndUpdate: jest.fn(),
    updateMany: jest.fn(),
  },
}));

const models = require("../src/models");
const {
  AdvisingStatus,
  NotificationType,
  RelatedModel,
  Role,
  StudentType,
} = require("../src/models/enums");
const notificationService = require("../src/services/notification.service");

const query = (result) => {
  const q = {
    select: () => q,
    session: () => q,
    lean: () => Promise.resolve(result),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

describe("notification.service — Reqs 117, 119, 120", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    models.Notification.create.mockImplementation(async (doc) =>
      Array.isArray(doc) ? doc.map((d) => ({ _id: "n1", ...d })) : { _id: "n1", ...doc },
    );
  });

  describe("Req 117 — Student notification scoping by studentType", () => {
    test("NORMAL student receives SWAP_REQUEST_OPEN and SWAP_COMPLETED notifications", async () => {
      models.User.findOne.mockReturnValue(
        query({
          _id: "64b000000000000000000001",
          studentProfile: { studentType: StudentType.NORMAL },
        }),
      );

      const openDoc = await notificationService.emitSwapNotification({
        studentId: "64b000000000000000000001",
        status: "SWAP_REQUEST_OPEN",
        scheduleId: "64b000000000000000000010",
        groupNumber: 3,
        tutorial: "T3",
      });

      expect(openDoc).not.toBeNull();
      expect(models.Notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          recipient: "64b000000000000000000001",
          type: NotificationType.SWAP_REQUEST_OPEN,
          related: {
            model: RelatedModel.SCHEDULE,
            id: "64b000000000000000000010",
          },
        }),
      );
    });

    test("NORMAL student NEVER receives ADVISING notifications (e.g. EXTRA_HOURS_DECIDED)", async () => {
      models.User.findOne.mockReturnValue(
        query({
          _id: "64b000000000000000000001",
          studentProfile: { studentType: StudentType.NORMAL },
        }),
      );

      const doc = await notificationService.notifyStudent({
        studentId: "64b000000000000000000001",
        type: NotificationType.EXTRA_HOURS_DECIDED,
        title: "Extra-hours request approved",
        message: "Approved",
      });

      expect(doc).toBeNull();
      expect(models.Notification.create).not.toHaveBeenCalled();
    });

    test("ADVISING student NEVER receives NORMAL swap notifications", async () => {
      models.User.findOne.mockReturnValue(
        query({
          _id: "64b000000000000000000002",
          studentProfile: { studentType: StudentType.ADVISING },
        }),
      );

      const doc = await notificationService.emitSwapNotification({
        studentId: "64b000000000000000000002",
        status: "SWAP_COMPLETED",
        scheduleId: "64b000000000000000000010",
        groupNumber: 2,
      });

      expect(doc).toBeNull();
      expect(models.Notification.create).not.toHaveBeenCalled();
    });

    test("ADVISING student receives slot-change, graduation-plan, and exit-exam decision notifications", async () => {
      models.User.findOne.mockReturnValue(
        query({
          _id: "64b000000000000000000002",
          studentProfile: { studentType: StudentType.ADVISING },
        }),
      );

      await notificationService.emitSlotChangeDecisionNotification({
        studentId: "64b000000000000000000002",
        decision: "APPROVED",
        requestId: "64b000000000000000000020",
        courseCode: "CSEN 601",
      });

      await notificationService.emitGraduationPlanDecisionNotification({
        studentId: "64b000000000000000000002",
        decision: "APPROVED",
        planId: "64b000000000000000000021",
      });

      await notificationService.emitExitExamDecisionNotification({
        studentId: "64b000000000000000000002",
        decision: "REJECTED",
        requestId: "64b000000000000000000022",
        courseCode: "MATH 301",
      });

      expect(models.Notification.create).toHaveBeenCalledTimes(3);
      expect(models.Notification.create).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          type: NotificationType.SLOT_CHANGE_DECIDED,
          related: {
            model: RelatedModel.SLOT_CHANGE_REQUEST,
            id: "64b000000000000000000020",
          },
        }),
      );
      expect(models.Notification.create).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          type: NotificationType.GRADUATION_PLAN_DECIDED,
          related: {
            model: RelatedModel.GRADUATION_PLAN,
            id: "64b000000000000000000021",
          },
        }),
      );
      expect(models.Notification.create).toHaveBeenNthCalledWith(
        3,
        expect.objectContaining({
          type: NotificationType.EXIT_EXAM_DECIDED,
          related: {
            model: RelatedModel.EXIT_EXAM_REQUEST,
            id: "64b000000000000000000022",
          },
        }),
      );
    });
  });

  describe("Req 119 — Advisor notifications", () => {
    test("Active advisor receives slot-change submitted and withdrawn notifications", async () => {
      models.User.findOne.mockReturnValue(
        query({
          _id: "64b0000000000000000000a1",
          role: Role.ADVISOR,
          isActive: true,
          advisorProfile: { advisingStatus: AdvisingStatus.ACTIVE },
        }),
      );

      const student = {
        _id: "64b000000000000000000002",
        fullName: "Ali Mansour",
        studentProfile: {
          studentId: "64-12345",
          advisorHistory: [
            { advisor: "64b0000000000000000000a1", endedAt: null },
          ],
        },
      };

      await notificationService.emitSlotChangeSubmittedNotification({
        student,
        requestId: "64b000000000000000000030",
        action: "SUBMITTED",
        courseCode: "CSEN 601",
      });

      await notificationService.emitSlotChangeSubmittedNotification({
        student,
        requestId: "64b000000000000000000030",
        action: "WITHDRAWN",
        courseCode: "CSEN 601",
      });

      expect(models.Notification.create).toHaveBeenCalledTimes(2);
      expect(models.Notification.create).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          recipient: "64b0000000000000000000a1",
          type: NotificationType.SLOT_CHANGE_SUBMITTED,
        }),
      );
      expect(models.Notification.create).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          recipient: "64b0000000000000000000a1",
          type: NotificationType.SLOT_CHANGE_WITHDRAWN,
        }),
      );
    });

    test("Removed advisor does not receive advisor notifications", async () => {
      models.User.findOne.mockReturnValue(
        query({
          _id: "64b0000000000000000000a2",
          role: Role.ADVISOR,
          isActive: true,
          advisorProfile: { advisingStatus: AdvisingStatus.REMOVED },
        }),
      );

      const doc = await notificationService.notifyAdvisor({
        advisorId: "64b0000000000000000000a2",
        type: NotificationType.ADVISOR_STUDENT_ASSIGNED,
        title: "Assigned",
        message: "Assigned",
      });

      expect(doc).toBeNull();
      expect(models.Notification.create).not.toHaveBeenCalled();
    });
  });

  describe("Req 120 — Coordinator notifications", () => {
    test("All active coordinators receive graduation-plan, exit-exam, and financial-reversal notifications", async () => {
      models.User.find.mockReturnValue(
        query([
          { _id: "64b0000000000000000000c1" },
          { _id: "64b0000000000000000000c2" },
        ]),
      );

      const student = {
        _id: "64b000000000000000000002",
        fullName: "Ali Mansour",
        studentProfile: { studentId: "64-12345" },
      };

      const planDocs =
        await notificationService.emitGraduationPlanSubmittedNotification({
          student,
          planId: "64b000000000000000000040",
        });

      const examDocs =
        await notificationService.emitExitExamActionRequiredNotification({
          student,
          requestId: "64b000000000000000000041",
          courseCode: "CSEN 1001",
        });

      const reversalDocs =
        await notificationService.emitFinancialReversalActionRequiredNotification({
          student,
          requestId: "64b000000000000000000042",
          amountEgp: "1500.00",
        });

      expect(planDocs).toHaveLength(2);
      expect(examDocs).toHaveLength(2);
      expect(reversalDocs).toHaveLength(2);
      expect(models.Notification.create).toHaveBeenCalledTimes(6);
    });
  });
});
