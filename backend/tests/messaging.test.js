/**
 * @file messaging.test.js
 * @description Who can chat, when a chat closes, and what leaving and deleting do.
 */

const { Conversation, Message, User } = require("../src/models");
const messaging = require("../src/services/messaging.service");
const { closedReason } = require("../src/utils/messaging");
const socketHub = require("../src/utils/socketHub");

jest.mock("../src/models");
jest.mock("../src/utils/socketHub", () => ({ emitToUsers: jest.fn() }));

const ID = (n) => String(n).padStart(24, "0");
const [STUDENT, ADVISOR, OTHER_ADVISOR, ATTENDEE, OUTSIDER] = [1, 2, 3, 4, 5].map(ID);
const CHAT = ID(9);
const SESSION = ID(7);
const DAY = 24 * 60 * 60 * 1000;

/** What the fake database holds; each test fills in what it needs. */
let db;

/**
 * Every model inherits the same `findById`, so Jest gives them one shared mock. One lookup serves
 * them all, answering by id, for both `await Model.findById(id)` and `.findById(id).select().lean()`.
 */
const lookup = (id) => {
  const value = { [CHAT]: db.conversation, [SESSION]: db.session, [STUDENT]: db.student }[id] ?? null;
  return Object.assign(Promise.resolve(value), { select: () => ({ lean: async () => value }) });
};

const direct = (members = []) => ({
  _id: CHAT,
  type: "DIRECT",
  student: STUDENT,
  advisor: ADVISOR,
  members,
});
const sessionChat = (members = []) => ({ _id: CHAT, type: "PEER_SESSION", session: SESSION, members });

const studentOf = (advisor) => ({
  studentProfile: { advisorHistory: [{ advisor, endedAt: null }] },
});
const sessionOf = (overrides = {}) => ({
  title: "Calculus revision",
  tutor: STUDENT,
  attendees: [{ student: ATTENDEE }],
  status: "SCHEDULED",
  endsAt: new Date(Date.now() + DAY),
  ...overrides,
});

const asUser = (id, role = "STUDENT") => ({ _id: id, role, fullName: `User ${id}` });

beforeEach(() => {
  jest.clearAllMocks();
  db = { conversation: null, session: null, student: studentOf(ADVISOR) };
  Conversation.findById.mockImplementation(lookup);
  User.findOne.mockReturnValue({ select: () => ({ lean: async () => ({ _id: ADVISOR }) }) });
  Conversation.updateOne.mockResolvedValue({ matchedCount: 1 });
  Message.create.mockImplementation(async (doc) => ({ _id: ID(8), createdAt: new Date(), ...doc }));
});

describe("closedReason", () => {
  const now = new Date("2027-01-10T12:00:00Z");

  it("closes a session chat 7 days after the session ends, not before", () => {
    const chat = sessionChat();
    const endedDaysAgo = (d) => ({ session: { status: "SCHEDULED", endsAt: new Date(now - d * DAY) } });
    expect(closedReason(chat, ATTENDEE, endedDaysAgo(6.9), now)).toBeNull();
    expect(closedReason(chat, ATTENDEE, endedDaysAgo(7), now)).toBe("SESSION_CHAT_CLOSED");
  });

  it("closes a cancelled session's chat", () => {
    const context = { session: { status: "CANCELLED", endsAt: new Date(now.getTime() + DAY) } };
    expect(closedReason(sessionChat(), ATTENDEE, context, now)).toBe("SESSION_CANCELLED");
  });

  it("stops someone who left from sending", () => {
    const chat = direct([{ user: STUDENT, state: "LEFT" }]);
    expect(closedReason(chat, STUDENT, { advisorIsCurrent: true }, now)).toBe("LEFT");
    expect(closedReason(chat, ADVISOR, { advisorIsCurrent: true }, now)).toBeNull();
  });

  it("closes an advisor chat once the advisor changed", () => {
    expect(closedReason(direct(), STUDENT, { advisorIsCurrent: false }, now)).toBe("ADVISOR_CHANGED");
  });
});

describe("sending", () => {
  it("lets the student send to their current advisor and pushes it to both", async () => {
    db.conversation = direct();

    const message = await messaging.sendMessage(asUser(STUDENT), CHAT, { body: "Hello" });

    expect(message.body).toBe("Hello");
    expect(socketHub.emitToUsers).toHaveBeenCalledWith(
      [STUDENT, ADVISOR],
      "message:new",
      expect.anything(),
    );
  });

  it("refuses a person who isn't in the chat with the same 404 as a missing chat", async () => {
    db.conversation = direct();
    await expect(
      messaging.sendMessage(asUser(OUTSIDER, "ADVISOR"), CHAT, { body: "Hi" }),
    ).rejects.toMatchObject({ statusCode: 404, code: "CHAT_NOT_FOUND" });
    expect(Message.create).not.toHaveBeenCalled();
  });

  it("refuses messages after the student was moved to another advisor", async () => {
    db.conversation = direct();
    db.student = studentOf(OTHER_ADVISOR);

    await expect(
      messaging.sendMessage(asUser(ADVISOR, "ADVISOR"), CHAT, { body: "Hi" }),
    ).rejects.toMatchObject({ statusCode: 409, code: "CHAT_CLOSED" });
  });

  describe("session chats", () => {
    it("reaches the tutor and attendees but not people who left the session", async () => {
      db.conversation = sessionChat();
      db.session = sessionOf();
      await messaging.sendMessage(asUser(ATTENDEE), CHAT, { body: "Hi all" });
      expect(socketHub.emitToUsers).toHaveBeenCalledWith(
        [STUDENT, ATTENDEE],
        "message:new",
        expect.anything(),
      );

      db.session = sessionOf({ attendees: [] });
      await expect(
        messaging.sendMessage(asUser(ATTENDEE), CHAT, { body: "Hi" }),
      ).rejects.toMatchObject({ code: "CHAT_NOT_FOUND" });
    });

    it("doesn't push to someone who left the chat", async () => {
      db.conversation = sessionChat([{ user: ATTENDEE, state: "LEFT" }]);
      db.session = sessionOf();

      await messaging.sendMessage(asUser(STUDENT), CHAT, { body: "Welcome" });

      expect(socketHub.emitToUsers).toHaveBeenCalledWith([STUDENT], "message:new", expect.anything());
    });
  });
});

describe("leaving and deleting", () => {
  it("hides a deleted chat from the student who deleted it", async () => {
    db.conversation = direct([{ user: STUDENT, state: "DELETED" }]);
    await expect(messaging.listMessages(asUser(STUDENT), CHAT)).rejects.toMatchObject({
      code: "CHAT_NOT_FOUND",
    });
  });

  it("lets only students leave or delete", async () => {
    await expect(messaging.leaveChat(asUser(ADVISOR, "ADVISOR"), CHAT)).rejects.toMatchObject({
      statusCode: 403,
    });
    await expect(messaging.deleteChat(asUser(ADVISOR, "ADVISOR"), CHAT)).rejects.toMatchObject({
      statusCode: 403,
    });
  });

  it("marks the chat LEFT for the student only", async () => {
    db.conversation = direct();
    await messaging.leaveChat(asUser(STUDENT), CHAT);
    expect(Conversation.updateOne).toHaveBeenCalledWith(
      { _id: CHAT, "members.user": STUDENT },
      { $set: expect.objectContaining({ "members.$.state": "LEFT" }) },
    );
  });
});
