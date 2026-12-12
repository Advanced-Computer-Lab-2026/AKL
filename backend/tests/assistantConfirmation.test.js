// No'ta must ask before any change: write tools stop the agent turn and wait,
// and only /tool-confirmation runs them. Gemini is played by a fetch mock.
process.env.GEMINI_API_KEY = "test-key";

jest.mock("../src/models", () => ({
  AssistantSession: {
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    create: jest.fn(),
    MAX_MESSAGES_PER_ROLE: 20,
    MAX_CONTEXT_WINDOW: 40,
    pruneSessionMessages: (messages) => messages,
  },
  User: { findOne: jest.fn(), findById: jest.fn() },
}));

const models = require("../src/models");
const { describeWriteAction } = require("../src/services/assistantConfirmation");
const { runAssistantAgentTurn } = require("../src/services/assistantAgent.service");
const { confirmPendingToolCall } = require("../src/services/assistant.service");

const admin = { _id: "64b0000000000000000000e1", role: "ADMINISTRATOR", fullName: "Karim Adel" };
const student = { _id: "64b0000000000000000000b9", role: "STUDENT", fullName: "Sara Ahmed" };

/** A Gemini reply asking for one function call, or plain text. */
const geminiCall = (name, args) => ({
  ok: true,
  json: async () => ({
    candidates: [{ content: { parts: [{ functionCall: { name, args } }] } }],
  }),
});
const geminiText = (text) => ({
  ok: true,
  json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }),
});

const lean = (value) => ({ lean: jest.fn().mockResolvedValue(value) });

/** A stored session as findOne returns it, with a working save(). */
function storedSession(owner) {
  const session = { sessionId: "s1", user: owner._id, messages: [], context: {} };
  session.save = jest.fn().mockResolvedValue(session);
  return session;
}

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = jest.fn();
});

describe("describing a change before No'ta makes it", () => {
  test("wallet credits name the amount and the student", async () => {
    const d = await describeWriteAction("manage_academic_or_financial_request", {
      requestType: "WALLET_ADJUSTMENT",
      action: "CREDIT_WALLET",
      amountEgp: 500,
      studentIdentifier: "Dina Khalil",
    });
    expect(d).toMatchObject({
      description: "add 500 EGP to Dina Khalil's wallet",
      done: "Added 500 EGP to Dina Khalil's wallet",
      confirmLabel: "Credit wallet",
      destructive: false,
    });
  });

  test("rejections and deletions are marked as risky", async () => {
    const reject = await describeWriteAction("manage_academic_or_financial_request", {
      requestType: "EXTRA_HOURS",
      action: "REJECT",
      studentIdentifier: "Kareem Hatem",
    });
    expect(reject.description).toBe("reject Kareem Hatem's latest extra-hours request");
    expect(reject.destructive).toBe(true);

    const remove = await describeWriteAction("mutate_database", {
      collection: "Notification",
      operation: "deleteMany",
    });
    expect(remove).toMatchObject({ confirmLabel: "Delete", destructive: true });
    expect(remove.description).not.toMatch(/database/i);
  });

  test("account changes list every change", async () => {
    const d = await describeWriteAction("manage_user_account", {
      identifier: "Sara Ahmed",
      gpa: 3.4,
      isActive: false,
    });
    expect(d.description).toBe("deactivate the account and set the GPA to 3.4 for Sara Ahmed");
  });

  test("broadcast notifications say who receives them", async () => {
    const d = await describeWriteAction("send_user_notification", {
      title: "Advising closes soon",
      recipientRole: "STUDENT",
    });
    expect(d.description).toBe('send "Advising closes soon" to all active students');
  });
});

describe("the agent stops and asks before a write tool", () => {
  test("an admin's account change is held, not run", async () => {
    global.fetch.mockResolvedValueOnce(
      geminiCall("manage_user_account", { identifier: "Sara Ahmed", gpa: 3.4 }),
    );

    const result = await runAssistantAgentTurn({ user: admin, message: "set Sara's GPA to 3.4" });

    expect(result.pendingToolCall).toMatchObject({
      toolName: "manage_user_account",
      args: { identifier: "Sara Ahmed", gpa: 3.4 },
      danger: true,
      kind: "BACKEND",
      confirmation: { confirmLabel: "Update account" },
    });
    expect(result.toolCalls).toContainEqual(result.pendingToolCall);
    expect(result.reply.content).toBe(
      "Before I do this, please confirm: I'm about to set the GPA to 3.4 for Sara Ahmed.",
    );
    expect(result.dataMutated).toBe(false);
    // Nothing was looked up or written, and Gemini was not asked to carry on.
    expect(models.User.findOne).not.toHaveBeenCalled();
    expect(models.User.findById).not.toHaveBeenCalled();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test("a role that can't use the tool gets no confirm prompt at all", async () => {
    global.fetch
      .mockResolvedValueOnce(geminiCall("manage_user_account", { identifier: "me", gpa: 4 }))
      .mockResolvedValueOnce(geminiText("That isn't something I can change for you."));

    const result = await runAssistantAgentTurn({ user: student, message: "make my GPA 4" });

    expect(result.pendingToolCall).toBeUndefined();
    expect(result.reply.content).toBe("That isn't something I can change for you.");
    expect(models.User.findById).not.toHaveBeenCalled();
  });
});

describe("confirming or cancelling the held change", () => {
  const pending = (overrides = {}) => ({
    callId: "call-1",
    toolName: "manage_user_account",
    args: { identifier: "sara.ahmed@student.guc.edu.eg", gpa: 3.4 },
    kind: "BACKEND",
    createdAt: new Date(),
    ...overrides,
  });

  function holdAction(owner, action) {
    models.AssistantSession.findOne.mockResolvedValue(storedSession(owner));
    models.AssistantSession.findOneAndUpdate.mockReturnValue(
      lean(action ? { pendingToolCall: action } : null),
    );
  }

  test("Confirm runs the change and No'ta says it's done", async () => {
    holdAction(admin, pending());
    const studentDoc = {
      _id: student._id,
      role: "STUDENT",
      studentProfile: { gpa: 1.84 },
      save: jest.fn().mockResolvedValue(undefined),
    };
    models.User.findOne.mockReturnValue(lean({ _id: student._id, role: "STUDENT" }));
    models.User.findById.mockResolvedValue(studentDoc);

    const result = await confirmPendingToolCall({
      user: admin, sessionId: "s1", callId: "call-1", confirmed: true,
    });

    expect(studentDoc.studentProfile.gpa).toBe(3.4);
    expect(studentDoc.save).toHaveBeenCalled();
    expect(result.dataMutated).toBe(true);
    expect(result.reply).toEqual({
      text: "Done! Updated sara.ahmed@student.guc.edu.eg's account.",
      mood: "ok",
    });
    // The held call is claimed atomically, for this user's session only.
    expect(models.AssistantSession.findOneAndUpdate).toHaveBeenCalledWith(
      { sessionId: "s1", user: admin._id, "pendingToolCall.callId": "call-1" },
      { $set: { pendingToolCall: null } },
    );
  });

  test("Cancel drops it without running anything", async () => {
    holdAction(admin, pending());
    const result = await confirmPendingToolCall({
      user: admin, sessionId: "s1", callId: "call-1", confirmed: false,
    });
    expect(result.reply).toEqual({ text: "Okay, I won't do that.", mood: "plain" });
    expect(models.User.findById).not.toHaveBeenCalled();
  });

  test("a change left waiting over 10 minutes does not run", async () => {
    holdAction(admin, pending({ createdAt: new Date(Date.now() - 11 * 60 * 1000) }));
    const result = await confirmPendingToolCall({
      user: admin, sessionId: "s1", callId: "call-1", confirmed: true,
    });
    expect(result.reply.text).toMatch(/didn't go ahead/);
    expect(models.User.findById).not.toHaveBeenCalled();
  });

  test("the role is checked again when the change runs", async () => {
    holdAction(student, pending());
    const result = await confirmPendingToolCall({
      user: student, sessionId: "s1", callId: "call-1", confirmed: true,
    });
    expect(result.reply).toEqual({
      text: "That isn't something your account can do.",
      mood: "bad",
    });
    expect(models.User.findById).not.toHaveBeenCalled();
  });

  test("confirming twice, or an unknown call, is refused", async () => {
    holdAction(admin, null);
    await expect(
      confirmPendingToolCall({ user: admin, sessionId: "s1", callId: "call-1", confirmed: true }),
    ).rejects.toMatchObject({ statusCode: 409, code: "NO_PENDING_ACTION" });
  });
});
