const { User } = require("../src/models");
const { ADVISORS, SEED_DATE, STAFF, STUDENTS } = require("../src/scripts/seedData");

// Every seeded account must pass the same model rules the real seed enforces.
describe("seed data", () => {
  const advisorProfile = {
    advisingStatus: "ACTIVE",
    addedAt: SEED_DATE,
    addedBy: "64b000000000000000000008",
  };

  const accounts = [
    ...STAFF,
    ...ADVISORS.map((data) => ({ ...data, role: "ADVISOR", advisorProfile })),
    ...STUDENTS.map(({ advisorEmail, ...data }) => ({ ...data, role: "STUDENT" })),
  ];

  test.each(accounts.map((account) => [account.email, account]))(
    "%s is valid",
    async (email, account) => {
      await expect(
        new User({ ...account, passwordHash: "x" }).validate(),
      ).resolves.toBeUndefined();
    },
  );

  test("covers every role, unique emails, and an inactive user", () => {
    const roles = new Set(accounts.map((account) => account.role));
    expect(roles).toEqual(
      new Set(["STUDENT", "ADVISOR", "COORDINATOR", "ADMINISTRATOR"]),
    );
    expect(new Set(accounts.map((a) => a.email)).size).toBe(accounts.length);
    expect(accounts.some((account) => account.isActive === false)).toBe(true);
  });
});
