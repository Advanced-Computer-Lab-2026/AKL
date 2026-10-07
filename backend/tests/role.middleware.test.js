const requireRole = require("../src/middleware/role.middleware");

const run = (middleware, user) => {
  const next = jest.fn();
  middleware({ user }, {}, next);
  return next.mock.calls[0][0];
};

describe("requireRole", () => {
  const guard = requireRole("ADVISOR", "COORDINATOR");

  test.each(["ADVISOR", "COORDINATOR"])("allows %s", (role) => {
    expect(run(guard, { role })).toBeUndefined();
  });

  test.each(["STUDENT", "ADMINISTRATOR"])("rejects %s with 403 FORBIDDEN", (role) => {
    expect(run(guard, { role })).toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
  });

  test("rejects a request with no user with 401", () => {
    expect(run(guard, undefined)).toMatchObject({ statusCode: 401 });
  });
});
