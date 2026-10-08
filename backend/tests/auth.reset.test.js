const bcrypt = require("bcryptjs");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findOne: jest.fn() },
  PasswordResetOtp: { findOne: jest.fn(), deleteMany: jest.fn(), create: jest.fn() },
  EmailLog: { create: jest.fn() },
}));
jest.mock("../src/services/email.service", () => ({ sendMail: jest.fn() }));

const OTP = "123456";
const EMAIL = "youssef.ali@student.guc.edu.eg";

/** Chainable stand-in for a Mongoose query that resolves to `result`. */
const query = (result) => {
  const q = {
    select: () => q,
    sort: () => q,
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

let app, models, sendMail, user, record;

beforeEach(() => {
  jest.isolateModules(() => {
    models = require("../src/models");
    sendMail = require("../src/services/email.service").sendMail;
    app = require("../src/app");
  });
  user = { _id: "u1", email: EMAIL, role: "STUDENT", isActive: true, save: jest.fn() };
  record = {
    otpHash: bcrypt.hashSync(OTP, 4),
    attempts: 0,
    save: jest.fn(),
  };
  models.User.findOne.mockImplementation(({ email }) => query(email === EMAIL ? user : null));
  models.PasswordResetOtp.findOne.mockImplementation(() => query(record));
});

const forgot = (email) => request(app).post("/api/auth/forgot-password").send({ email });
const reset = (body) => request(app).post("/api/auth/reset-password").send(body);

describe("POST /api/auth/forgot-password", () => {
  test("emails an OTP to an active user", async () => {
    const res = await forgot(EMAIL);
    expect(res.status).toBe(200);
    expect(models.PasswordResetOtp.create).toHaveBeenCalled();
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ template: "PASSWORD_RESET_OTP" }),
    );
  });

  test("gives the same response and sends nothing for unknown or inactive accounts", async () => {
    const unknown = await forgot("nobody@student.guc.edu.eg");
    user.isActive = false;
    const inactive = await forgot(EMAIL);
    expect(unknown.status).toBe(200);
    expect(inactive.body).toEqual(unknown.body);
    expect(sendMail).not.toHaveBeenCalled();
  });
});

describe("POST /api/auth/reset-password", () => {
  const body = { email: EMAIL, otp: OTP, newPassword: "New-Password-1" };

  test("sets the new password with a correct OTP", async () => {
    const res = await reset(body);
    expect(res.status).toBe(200);
    expect(record.usedAt).toBeInstanceOf(Date);
    expect(await bcrypt.compare("New-Password-1", user.passwordHash)).toBe(true);
  });

  test("rejects a wrong OTP and counts the attempt", async () => {
    const res = await reset({ ...body, otp: "000000" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_OTP");
    expect(record.attempts).toBe(1);
    expect(user.save).not.toHaveBeenCalled();
  });

  test("rejects after too many attempts, even with the right OTP", async () => {
    record.attempts = 5;
    expect((await reset(body)).status).toBe(400);
  });

  test("rejects when no valid (unused, unexpired) OTP exists", async () => {
    record = null;
    expect((await reset(body)).status).toBe(400);
  });
});
