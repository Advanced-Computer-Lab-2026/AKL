const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const request = require("supertest");
const app = require("../src/app");
const env = require("../src/config/env");
const { AssistantSession, User } = require("../src/models");
const {
  AcademicStanding,
  Major,
  Role,
  StudentType,
} = require("../src/models/enums");

describe("POST /api/assistant", () => {
  let mongo;
  let studentA;
  let studentB;
  let tokenA;
  let tokenB;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());

    studentA = await User.create({
      email: "assistant.a@student.guc.edu.eg",
      passwordHash: "hashed-password",
      fullName: "Student Alpha",
      role: Role.STUDENT,
      isActive: true,
      studentProfile: {
        studentId: "91-10001",
        studentType: StudentType.NORMAL,
        major: Major.CS,
        currentSemester: 3,
        studyGroup: "T1",
        gpa: 1.9,
        academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      },
    });

    studentB = await User.create({
      email: "assistant.b@student.guc.edu.eg",
      passwordHash: "hashed-password",
      fullName: "Student Beta",
      role: Role.STUDENT,
      isActive: true,
      studentProfile: {
        studentId: "91-10002",
        studentType: StudentType.NORMAL,
        major: Major.CS,
        currentSemester: 3,
        studyGroup: "T2",
        gpa: 2.1,
        academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      },
    });

    tokenA = jwt.sign({ sub: String(studentA._id) }, env.jwtSecret, {
      expiresIn: "15m",
    });
    tokenB = jwt.sign({ sub: String(studentB._id) }, env.jwtSecret, {
      expiresIn: "15m",
    });
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
  });

  beforeEach(async () => {
    await AssistantSession.deleteMany({});
  });

  test("returns empty session JSON when sending { sessionId } only", async () => {
    const res = await request(app)
      .post("/api/assistant")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ sessionId: "sess-only-1" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      sessionId: "sess-only-1",
      userId: String(studentA._id),
      maxMessagesPerRole: 5,
      maxContextWindow: 10,
      messages: [],
      entries: [],
    });
  });

  test("stores user and assistant messages, triggers pipeline, and caps history at 5 user + 5 AI (10 windows)", async () => {
    const sessionId = "sess-rolling-10";

    for (let turn = 1; turn <= 7; turn += 1) {
      const res = await request(app)
        .post("/api/assistant")
        .set("Authorization", `Bearer ${tokenA}`)
        .send({ sessionId, message: `Question ${turn}` });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.pipelineImplemented).toBe(false);
      expect(res.body.data.reply.text).toBe(
        "I can't connect to my brain right now, please wait a moment",
      );
    }

    const fetched = await request(app)
      .post("/api/assistant")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ sessionId });

    expect(fetched.status).toBe(200);
    const { messages, entries } = fetched.body.data;
    const userMsgs = messages.filter((m) => m.role === "user");
    const aiMsgs = messages.filter((m) => m.role === "assistant");

    expect(messages).toHaveLength(10);
    expect(userMsgs).toHaveLength(5);
    expect(aiMsgs).toHaveLength(5);
    expect(userMsgs.map((m) => m.content)).toEqual([
      "Question 3",
      "Question 4",
      "Question 5",
      "Question 6",
      "Question 7",
    ]);
    expect(entries).toHaveLength(5);
    expect(entries[0].question).toBe("Question 3");
    expect(entries[4].question).toBe("Question 7");
  });

  test("prevents another user from accessing a foreign sessionId", async () => {
    await request(app)
      .post("/api/assistant")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ sessionId: "private-sess", message: "My private question" });

    const intruder = await request(app)
      .post("/api/assistant")
      .set("Authorization", `Bearer ${tokenB}`)
      .send({ sessionId: "private-sess" });

    expect(intruder.status).toBe(404);
  });
});
