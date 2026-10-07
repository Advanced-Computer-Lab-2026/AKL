const { User } = require("../../src/models");
const { isEmailAllowedForRole } = require("../../src/utils/emailDomain");

const studentProfile = {
  studentId: "58-12345",
  studentType: "NORMAL",
  major: "CS",
  currentSemester: 5,
  studyGroup: "T5",
  academicStanding: "GOOD_ACADEMIC_STANDING",
};

const errorPaths = async (data) => {
  try {
    await new User({ fullName: "Test", passwordHash: "x", ...data }).validate();
    return [];
  } catch (error) {
    return Object.keys(error.errors);
  }
};

describe("isEmailAllowedForRole", () => {
  test.each([
    ["sara@student.guc.edu.eg", "STUDENT", true],
    ["  Sara@Student.GUC.edu.eg ", "STUDENT", true],
    ["nada@guc.edu.eg", "ADVISOR", true],
    ["karim@guc.edu.eg", "ADMINISTRATOR", true],
    ["sara@guc.edu.eg", "STUDENT", false],
    ["nada@student.guc.edu.eg", "ADVISOR", false],
    ["x@evil.student.guc.edu.eg", "STUDENT", false],
    ["x@student.guc.edu.eg.com", "STUDENT", false],
    ["x@notguc.edu.eg", "COORDINATOR", false],
    ["no-at-sign", "STUDENT", false],
  ])("%s as %s -> %s", (email, role, expected) => {
    expect(isEmailAllowedForRole(email, role)).toBe(expected);
  });
});

describe("User pre-validate rules", () => {
  test("accepts a valid normal student", async () => {
    expect(
      await errorPaths({
        email: "sara@student.guc.edu.eg",
        role: "STUDENT",
        studentProfile,
      }),
    ).toEqual([]);
  });

  test("rejects a role/domain mismatch", async () => {
    expect(
      await errorPaths({ email: "nada@student.guc.edu.eg", role: "ADVISOR" }),
    ).toContain("email");
  });

  test("requires a studentProfile for students and forbids it for staff", async () => {
    expect(
      await errorPaths({ email: "sara@student.guc.edu.eg", role: "STUDENT" }),
    ).toContain("studentProfile");
    expect(
      await errorPaths({
        email: "mona@guc.edu.eg",
        role: "COORDINATOR",
        studentProfile,
      }),
    ).toContain("studentProfile");
  });

  test("requires advisingReason for advising students", async () => {
    expect(
      await errorPaths({
        email: "youssef@student.guc.edu.eg",
        role: "STUDENT",
        studentProfile: { ...studentProfile, studentType: "ADVISING" },
      }),
    ).toContain("studentProfile.advisingReason");
  });

  test("forbids advisingReason and advisors for normal students", async () => {
    const paths = await errorPaths({
      email: "sara@student.guc.edu.eg",
      role: "STUDENT",
      studentProfile: {
        ...studentProfile,
        advisingReason: "PROBATION",
        advisorHistory: [
          {
            advisor: "64b000000000000000000009",
            assignedAt: new Date(),
            assignedBy: "64b000000000000000000008",
          },
        ],
      },
    });

    expect(paths).toEqual(
      expect.arrayContaining([
        "studentProfile.advisingReason",
        "studentProfile.advisorHistory",
      ]),
    );
  });

  test("rejects an unknown advisingReason", async () => {
    expect(
      await errorPaths({
        email: "youssef@student.guc.edu.eg",
        role: "STUDENT",
        studentProfile: {
          ...studentProfile,
          studentType: "ADVISING",
          advisingReason: "BORED",
        },
      }),
    ).toContain("studentProfile.advisingReason");
  });
});

describe("User staff rules", () => {
  const advisorProfile = {
    advisingStatus: "ACTIVE",
    addedAt: new Date("2026-09-01"),
    addedBy: "64b000000000000000000008",
  };

  test("accepts a valid advisor with an advisorProfile", async () => {
    expect(
      await errorPaths({
        email: "nada@guc.edu.eg",
        role: "ADVISOR",
        advisorProfile,
      }),
    ).toEqual([]);
  });

  test("requires an advisorProfile for advisors", async () => {
    expect(
      await errorPaths({ email: "nada@guc.edu.eg", role: "ADVISOR" }),
    ).toContain("advisorProfile");
  });

  test("requires addedAt and addedBy on the advisorProfile", async () => {
    const paths = await errorPaths({
      email: "nada@guc.edu.eg",
      role: "ADVISOR",
      advisorProfile: { advisingStatus: "ACTIVE" },
    });

    expect(paths).toEqual(
      expect.arrayContaining([
        "advisorProfile.addedAt",
        "advisorProfile.addedBy",
      ]),
    );
  });

  test("rejects an unknown advisingStatus", async () => {
    expect(
      await errorPaths({
        email: "nada@guc.edu.eg",
        role: "ADVISOR",
        advisorProfile: { ...advisorProfile, advisingStatus: "FIRED" },
      }),
    ).toContain("advisorProfile.advisingStatus");
  });

  test.each(["COORDINATOR", "ADMINISTRATOR"])(
    "accepts a %s with no profile and forbids an advisorProfile",
    async (role) => {
      const email = "staff@guc.edu.eg";
      expect(await errorPaths({ email, role })).toEqual([]);
      expect(await errorPaths({ email, role, advisorProfile })).toContain(
        "advisorProfile",
      );
    },
  );

  test("rejects staff on the student domain and a student on the staff domain", async () => {
    expect(
      await errorPaths({ email: "karim@student.guc.edu.eg", role: "ADMINISTRATOR" }),
    ).toContain("email");
    expect(
      await errorPaths({ email: "mona@student.guc.edu.eg", role: "COORDINATOR" }),
    ).toContain("email");
  });
});
