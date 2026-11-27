const { MandatoryRemovalRequest, Schedule, Course } = require("../src/models");

jest.mock("../src/utils/term", () => ({ getCurrentTerm: jest.fn() }));
jest.mock("../src/services/academicHistory.service", () => ({ findAdvisingStudent: jest.fn() }));
jest.mock("../src/services/eligibleCourses.service", () => ({ findEligibleOfferings: jest.fn() }));
jest.mock("../src/services/mandatoryCourses.service", () => ({ getMandatoryCourses: jest.fn() }));
jest.mock("../src/services/notification.service", () => ({ notifyCoordinators: jest.fn() }));

const { getCurrentTerm } = require("../src/utils/term");
const { findAdvisingStudent } = require("../src/services/academicHistory.service");
const { findEligibleOfferings } = require("../src/services/eligibleCourses.service");
const { getMandatoryCourses } = require("../src/services/mandatoryCourses.service");
const {
  createRemovalRequest,
  decideRemovalRequest,
  getMandatoryCoursesWithEligibility,
} = require("../src/services/mandatoryRemoval.service");

const ID = (n) => `64b00000000000000000000${n}`;
const ADVISOR = { _id: ID(1) };
const COORDINATOR = { _id: ID(2) };
const STUDENT = ID(5);
const MATH = ID(7);
const PHYS = ID(8);
const CS = ID(9);

const course = (courseId, courseCode, latestStatus, sitting) => ({
  courseId,
  courseCode,
  latestStatus,
  attempts: [{ status: latestStatus, result: sitting ? { sitting } : null }],
});

const setup = ({ hours = 100, mandatory }) => {
  findAdvisingStudent.mockResolvedValue({
    _id: STUDENT,
    studentProfile: { completedCreditHours: hours, advisorHistory: [{ advisor: { _id: ADVISOR._id } }] },
  });
  getMandatoryCourses.mockResolvedValue({ mandatoryCourses: mandatory });
};

const request = (courseId, reason) => createRemovalRequest(ADVISOR, STUDENT, courseId, { reason });
const rejectedWith = (promise, code) => expect(promise).rejects.toMatchObject({ code });

beforeEach(() => {
  jest.restoreAllMocks();
  getCurrentTerm.mockResolvedValue({ _id: ID(3), season: "WINTER" });
  findEligibleOfferings.mockResolvedValue([]);
  jest.spyOn(MandatoryRemovalRequest, "findOne").mockResolvedValue(null);
  jest.spyOn(MandatoryRemovalRequest, "create").mockImplementation(async (doc) => ({ _id: ID(6), ...doc }));
  jest.spyOn(Schedule, "findOne").mockReturnValue({ select: () => ({ lean: async () => null }) });
  jest.spyOn(Schedule, "updateOne").mockResolvedValue({});
  jest.spyOn(Course, "find").mockReturnValue({ select: () => ({ lean: async () => [] }) });
});

describe("createRemovalRequest: only the assigned advisor", () => {
  test("another advisor is refused, and so is any advisor once the assignment has ended", async () => {
    setup({ mandatory: [course(MATH, "MATH 301", "FAILED", "REGULAR")] });
    await rejectedWith(createRemovalRequest({ _id: ID(4) }, STUDENT, MATH, { reason: "MAKEUP_ELIGIBILITY" }), "NOT_ASSIGNED_ADVISOR");

    findAdvisingStudent.mockResolvedValue({
      _id: STUDENT,
      studentProfile: { completedCreditHours: 100, advisorHistory: [{ advisor: { _id: ADVISOR._id }, endedAt: new Date() }] },
    });
    await rejectedWith(request(MATH, "MAKEUP_ELIGIBILITY"), "NOT_ASSIGNED_ADVISOR");
    expect(MandatoryRemovalRequest.create).not.toHaveBeenCalled();
  });
});

describe("createRemovalRequest: makeup eligibility", () => {
  test("first makeup is always available while it is untaken", async () => {
    setup({ mandatory: [course(MATH, "MATH 301", "FAILED", "REGULAR")] });

    const created = await request(MATH, "MAKEUP_ELIGIBILITY");

    expect(created).toMatchObject({ reason: "MAKEUP_ELIGIBILITY", status: "PENDING" });
    expect(MandatoryRemovalRequest.create).toHaveBeenCalledWith(
      expect.objectContaining({ requestedBy: ADVISOR._id, student: STUDENT }),
    );
  });

  test("second makeup is valid with one or two failed courses", async () => {
    setup({ mandatory: [course(MATH, "MATH 301", "FAILED", "FIRST_MAKEUP"), course(PHYS, "PHYS 101", "FAILED", "REGULAR")] });

    await expect(request(MATH, "MAKEUP_ELIGIBILITY")).resolves.toBeDefined();
  });

  test("second makeup is refused with three failed courses", async () => {
    setup({
      mandatory: [
        course(MATH, "MATH 301", "FAILED", "FIRST_MAKEUP"),
        course(PHYS, "PHYS 101", "FAILED", "REGULAR"),
        course(CS, "CSEN 301", "FAILED", "REGULAR"),
      ],
    });

    await rejectedWith(request(MATH, "MAKEUP_ELIGIBILITY"), "REMOVAL_NOT_ALLOWED");
  });

  test("is refused after the second makeup, and for an unattended course", async () => {
    setup({ mandatory: [course(MATH, "MATH 301", "FAILED", "SECOND_MAKEUP"), course(PHYS, "PHYS 101", "UNATTENDED")] });

    await rejectedWith(request(MATH, "MAKEUP_ELIGIBILITY"), "REMOVAL_NOT_ALLOWED");
    await rejectedWith(request(PHYS, "MAKEUP_ELIGIBILITY"), "REMOVAL_NOT_ALLOWED");
  });
});

describe("createRemovalRequest: deferral", () => {
  test("over 157 hours is allowed; exactly 157 is not", async () => {
    setup({ hours: 158, mandatory: [course(MATH, "MATH 301", "FAILED", "REGULAR")] });
    await expect(request(MATH, "DEFERRAL_OVER_157_HOURS")).resolves.toBeDefined();

    setup({ hours: 157, mandatory: [course(MATH, "MATH 301", "FAILED", "REGULAR")] });
    await rejectedWith(request(MATH, "DEFERRAL_OVER_157_HOURS"), "REMOVAL_NOT_ALLOWED");
  });

  test("restricted pair: another mandatory course of the same subject", async () => {
    setup({ mandatory: [course(MATH, "MATH 301", "FAILED"), course(PHYS, "MATH 203", "FAILED")] });

    await expect(request(MATH, "DEFERRAL_RESTRICTED_PAIR")).resolves.toBeDefined();
  });

  test("restricted pair: a drafted course of the same subject", async () => {
    setup({ mandatory: [course(MATH, "CSEN 301", "FAILED")] });
    Schedule.findOne.mockReturnValue({ select: () => ({ lean: async () => ({ entries: [{ course: CS }] }) }) });
    Course.find.mockReturnValue({ select: () => ({ lean: async () => [{ _id: CS, code: "CSEN 102" }] }) });

    await expect(request(MATH, "DEFERRAL_RESTRICTED_PAIR")).resolves.toBeDefined();
  });

  test("restricted pair is refused when no other course shares the subject", async () => {
    setup({ mandatory: [course(MATH, "MATH 301", "FAILED"), course(PHYS, "PHYS 101", "FAILED")] });

    await rejectedWith(request(MATH, "DEFERRAL_RESTRICTED_PAIR"), "REMOVAL_NOT_ALLOWED");
  });

  test("restricted pair applies only to CS, Math, or Physics courses", async () => {
    setup({ mandatory: [course(MATH, "DMET 501", "UNATTENDED"), course(PHYS, "DMET 502", "UNATTENDED")] });

    await rejectedWith(request(MATH, "DEFERRAL_RESTRICTED_PAIR"), "REMOVAL_NOT_ALLOWED");
  });

  test("restricted pair: an eligible CS, Math, or Physics offering in the current term before a draft exists", async () => {
    findAdvisingStudent.mockResolvedValue({
      _id: STUDENT,
      studentProfile: {
        major: "CS",
        currentSemester: 3,
        completedCreditHours: 40,
        advisorHistory: [{ advisor: { _id: ADVISOR._id } }],
      },
    });
    getMandatoryCourses.mockResolvedValue({
      mandatoryCourses: [course(MATH, "MATH 203", "FAILED", "SECOND_MAKEUP")],
    });
    findEligibleOfferings.mockResolvedValue([{ course: { _id: PHYS, code: "MATH 301" } }]);

    await expect(request(MATH, "DEFERRAL_RESTRICTED_PAIR")).resolves.toBeDefined();
  });

  test("getMandatoryCoursesWithEligibility attaches per-reason eligibility flags", async () => {
    findAdvisingStudent.mockResolvedValue({
      _id: STUDENT,
      studentProfile: {
        major: "CS",
        currentSemester: 3,
        completedCreditHours: 160,
        advisorHistory: [{ advisor: { _id: ADVISOR._id } }],
      },
    });
    getMandatoryCourses.mockResolvedValue({
      student: { id: STUDENT },
      advisorId: ADVISOR._id,
      mandatoryCourses: [course(MATH, "MATH 203", "FAILED", "SECOND_MAKEUP")],
      totalCreditHours: 4,
    });
    findEligibleOfferings.mockResolvedValue([{ course: { _id: PHYS, code: "MATH 301" } }]);

    const result = await getMandatoryCoursesWithEligibility(STUDENT);

    expect(result.mandatoryCourses[0].reasonEligibility).toMatchObject({
      MAKEUP_ELIGIBILITY: { allowed: false },
      DEFERRAL_OVER_157_HOURS: { allowed: true },
      DEFERRAL_RESTRICTED_PAIR: { allowed: true },
    });
  });
});

describe("createRemovalRequest: other checks", () => {
  test("a course that is not mandatory is a 404", async () => {
    setup({ mandatory: [course(MATH, "MATH 301", "FAILED", "REGULAR")] });

    await rejectedWith(request(PHYS, "MAKEUP_ELIGIBILITY"), "COURSE_NOT_MANDATORY");
  });

  test("a second pending request for the same course is a 409", async () => {
    setup({ mandatory: [course(MATH, "MATH 301", "FAILED", "REGULAR")] });
    MandatoryRemovalRequest.findOne.mockResolvedValue({ _id: ID(6) });

    await rejectedWith(request(MATH, "MAKEUP_ELIGIBILITY"), "REQUEST_ALREADY_PENDING");
  });

  test("a malformed course id is a 400", async () => {
    await rejectedWith(request("nope", "MAKEUP_ELIGIBILITY"), "INVALID_COURSE_ID");
  });
});

describe("decideRemovalRequest", () => {
  const pending = (status = "PENDING") => {
    const doc = { _id: ID(6), reason: "MAKEUP_ELIGIBILITY", status };
    doc.set = jest.fn((fields) => Object.assign(doc, fields));
    doc.save = jest.fn().mockResolvedValue(doc);
    return doc;
  };

  test("approves a pending request and records who decided", async () => {
    const doc = pending();
    MandatoryRemovalRequest.findOne.mockResolvedValue(doc);

    doc.student = STUDENT;
    doc.term = ID(3);
    doc.course = ID(4);
    const result = await decideRemovalRequest(COORDINATOR, STUDENT, ID(6), "APPROVED", "ok");

    expect(result.status).toBe("APPROVED");
    expect(doc.responseNote).toBe("ok");
    // The course is pulled from the student's unprocessed advising draft.
    const [filter, update] = Schedule.updateOne.mock.calls[0];
    expect(filter.workflowStatus).toEqual({ $ne: "PROCESSED" });
    expect(update).toEqual({ $pull: { entries: { course: ID(4) } } });
    expect(doc.decidedBy).toBe(COORDINATOR._id);
    expect(doc.statusUpdatedAt).toBeInstanceOf(Date);
    expect(doc.save).toHaveBeenCalled();
  });

  test("a rejection leaves the draft alone", async () => {
    MandatoryRemovalRequest.findOne.mockResolvedValue(pending());

    await decideRemovalRequest(COORDINATOR, STUDENT, ID(6), "REJECTED", "no");

    expect(Schedule.updateOne).not.toHaveBeenCalled();
  });

  test("a decided request cannot be decided again", async () => {
    MandatoryRemovalRequest.findOne.mockResolvedValue(pending("REJECTED"));

    await rejectedWith(decideRemovalRequest(COORDINATOR, STUDENT, ID(6), "APPROVED"), "REQUEST_ALREADY_DECIDED");
  });

  test("an unknown request is a 404", async () => {
    await rejectedWith(decideRemovalRequest(COORDINATOR, STUDENT, ID(6), "APPROVED"), "REQUEST_NOT_FOUND");
  });
});
