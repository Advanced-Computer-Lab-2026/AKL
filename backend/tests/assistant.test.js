const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const request = require("supertest");
const { z } = require("zod");
const app = require("../src/app");
const env = require("../src/config/env");
const { createAssistantRateLimiter } = require("../src/middleware/rateLimit.middleware");
const errorMiddleware = require("../src/middleware/error.middleware");
const { AssistantSession, User } = require("../src/models");
const {
  AcademicStanding,
  Major,
  Role,
  StudentType,
} = require("../src/models/enums");
const {
  authorizeAndValidateToolCall,
  getToolCatalogForUser,
  getToolsForRole,
  registerAssistantTool,
  unregisterAssistantTool,
} = require("../src/services/assistantTools.service");
const {
  getNavigationPagesForUser,
} = require("../src/services/assistantNavigation.service");
const {
  BRAIN_OFFLINE_MESSAGE,
  PROCESSING_ERROR_MESSAGE,
  TIMEOUT_MESSAGE,
  WEBSITE_CONTEXT,
  runAssistantPipeline,
} = require("../src/services/assistantPipeline.service");

describe("AI Assistant 8-Stage Pipeline (/api/assistant)", () => {
  let mongo;
  let studentA;
  let studentB;
  let adminUser;
  let tokenA;
  let tokenB;
  let adminToken;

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

    adminUser = await User.create({
      email: "assistant.admin@guc.edu.eg",
      passwordHash: "hashed-password",
      fullName: "Admin User",
      role: Role.ADMINISTRATOR,
      isActive: true,
    });

    tokenA = jwt.sign({ sub: String(studentA._id) }, env.jwtSecret, {
      expiresIn: "15m",
    });
    tokenB = jwt.sign({ sub: String(studentB._id) }, env.jwtSecret, {
      expiresIn: "15m",
    });
    adminToken = jwt.sign({ sub: String(adminUser._id) }, env.jwtSecret, {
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

  test("Stage 1 & 2: creates pre-turn chatBackup copy and supports restoring from backup", async () => {
    const sessionId = "sess-backup-1";

    await request(app)
      .post("/api/assistant")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ sessionId, message: "First turn before backup" });

    await request(app)
      .post("/api/assistant")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ sessionId, message: "Second turn (backup holds first turn)" });

    const stored = await AssistantSession.findOne({ sessionId }).lean();
    expect(stored.chatBackup).toBeTruthy();
    expect(stored.chatBackup.messages).toHaveLength(2);
    expect(stored.messages).toHaveLength(4);

    const restored = await request(app)
      .post("/api/assistant/restore-backup")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ sessionId });

    expect(restored.status).toBe(200);
    expect(restored.body.data.messages).toHaveLength(2);
    expect(restored.body.data.messages[0].content).toBe(
      "First turn before backup",
    );
  });

  test("Stage 3: sanitizes HTML/scripts, filters profanity without false-matching academic words, and rejects spoofed roles", async () => {
    // Academic words like "class", "pass", "assessment", "assistant" must NOT trigger profanity filter
    const cleanRes = await request(app)
      .post("/api/assistant")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        sessionId: "sess-sanitize",
        message:
          "<script>alert(1)</script> Switch <b>theme</b> to dark mode for my class assessment",
      });

    expect(cleanRes.status).toBe(200);
    expect(cleanRes.body.data.blocked).toBe(false);
    expect(cleanRes.body.data.toolCall?.args).toEqual({ theme: "dark" });
    expect(cleanRes.body.data.messages[0].content).not.toContain("<script>");
    expect(cleanRes.body.data.messages[0].content).not.toContain("<b>");

    // Profanity is blocked before reaching subagent/tools
    const profaneRes = await request(app)
      .post("/api/assistant")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        sessionId: "sess-profane",
        message: "fuck this switch theme to dark",
      });

    expect(profaneRes.status).toBe(200);
    expect(profaneRes.body.data.blocked).toBe(true);
    expect(profaneRes.body.data.blockedReason).toBe("PROFANITY");
    expect(profaneRes.body.data.toolCalls).toEqual([]);
    expect(profaneRes.body.data.reply.mood).toBe("bad");

    // Client spoofing ADMINISTRATOR role in `context.role` while authenticated as STUDENT is rejected
    const spoofRes = await request(app)
      .post("/api/assistant")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        sessionId: "sess-spoof",
        message: "Hello",
        context: { role: "ADMINISTRATOR" },
      });
    expect(spoofRes.status).toBe(403);

    // Non-admin asking to disable a student account is blocked by subagent role guard
    const privEscRes = await request(app)
      .post("/api/assistant")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        sessionId: "sess-privesc",
        message: "Disable student account 58-12345",
      });
    expect(privEscRes.status).toBe(200);
    expect(privEscRes.body.data.toolCalls).toEqual([]);
    expect(privEscRes.body.data.reply.text).toMatch(/permission/i);
  });

  test("Stages 4, 5 & 6: subagent selects change_theme, captures pre-change snapshot, main agent emits toolCalls + reply, and /revert restores previous theme", async () => {
    const sessionId = "sess-theme-revert";

    const res = await request(app)
      .post("/api/assistant")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        sessionId,
        message: "Please switch my theme to dark mode",
        context: { palette: "sage", role: Role.STUDENT },
      });

    expect(res.status).toBe(200);
    expect(res.body.data.pipelineImplemented).toBe(true);
    expect(res.body.data.subagent).toEqual({
      requiresTools: true,
      selectedToolNames: ["change_theme"],
      forbiddenToolName: null,
    });
    expect(res.body.data.toolCalls).toHaveLength(1);
    expect(res.body.data.toolCall).toMatchObject({
      toolName: "change_theme",
      args: { theme: "dark" },
      beforeState: { theme: "sage" },
      danger: false,
      kind: "FRONTEND",
    });
    expect(res.body.data.reply.revert).toMatchObject({
      toolName: "change_theme",
      kind: "FRONTEND",
      beforeState: { theme: "sage" },
      reverted: false,
    });

    const snapshotId = res.body.data.reply.revert.snapshotId;

    // User clicks "Revert changes"
    const revertRes = await request(app)
      .post("/api/assistant/revert")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ sessionId, snapshotId });

    expect(revertRes.status).toBe(200);
    expect(revertRes.body.data.revertedSnapshot.status).toBe("REVERTED");
    expect(revertRes.body.data.revertToolCall).toMatchObject({
      toolName: "change_theme",
      args: { theme: "sage" },
    });
    expect(revertRes.body.data.reply.text).toBe(
      "Reverted your theme back to Sage sidebar.",
    );
  });

  test("Stage 5 abnormal rollback: automatically reverts backend state when a backend tool throws midway", async () => {
    let fakeDbValue = "ORIGINAL";

    registerAssistantTool({
      name: "test_flaky_backend_tool",
      description: "Mutates state then throws to test abnormal rollback.",
      roles: [Role.ADMINISTRATOR],
      danger: false,
      kind: "BACKEND",
      matchIntent: (msg) =>
        msg.includes("trigger flaky tool") ? { matched: true, args: {} } : null,
      captureSnapshot: () => ({ value: fakeDbValue }),
      revertSnapshot: ({ beforeState }) => {
        fakeDbValue = beforeState.value;
      },
      execute: async () => {
        fakeDbValue = "CORRUPTED_PARTIAL_WRITE";
        throw new Error("Simulated mid-write failure");
      },
    });

    try {
      const res = await request(app)
        .post("/api/assistant")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          sessionId: "sess-abnormal-rollback",
          message: "please trigger flaky tool",
        });

      expect(res.status).toBe(500);
      expect(fakeDbValue).toBe("ORIGINAL");
    } finally {
      unregisterAssistantTool("test_flaky_backend_tool");
    }
  });

  test("Stage 7: enforces `roles` and `danger: true` confirmation popup workflow", async () => {
    let executedCount = 0;
    registerAssistantTool({
      name: "test_dangerous_action",
      description: "Destructive test action requiring confirmation.",
      roles: [Role.ADMINISTRATOR],
      danger: true,
      kind: "BACKEND",
      parametersSchema: z.object({ studentId: z.string() }),
      matchIntent: (msg) =>
        msg.includes("run dangerous test")
          ? { matched: true, args: { studentId: "58-12345" } }
          : null,
      captureSnapshot: () => ({ wasActive: true }),
      revertSnapshot: () => ({
        replyText: "Re-activated 58-12345.",
        mood: "ok",
      }),
      execute: async ({ args }) => {
        executedCount += 1;
        return {
          replyText: `Deactivated account ${args.studentId}.`,
          mood: "ok",
        };
      },
    });

    try {
      expect(
        getToolsForRole(Role.STUDENT).map((t) => t.name),
      ).not.toContain("test_dangerous_action");
      expect(() =>
        authorizeAndValidateToolCall(studentA, "test_dangerous_action", {
          studentId: "58-12345",
        }),
      ).toThrow(/not permitted/i);

      // Admin triggers the dangerous tool through the pipeline -> deferred, not executed yet
      const askRes = await request(app)
        .post("/api/assistant")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          sessionId: "sess-danger-1",
          message: "run dangerous test",
        });

      expect(askRes.status).toBe(200);
      expect(executedCount).toBe(0);
      expect(askRes.body.data.pendingToolCall).toMatchObject({
        toolName: "test_dangerous_action",
        danger: true,
        kind: "BACKEND",
      });

      const callId = askRes.body.data.pendingToolCall.callId;

      // Confirming executes the tool and attaches a Stage 5 revert handle
      const confirmRes = await request(app)
        .post("/api/assistant/tool-confirmation")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          sessionId: "sess-danger-1",
          callId,
          confirmed: true,
        });

      expect(confirmRes.status).toBe(200);
      expect(executedCount).toBe(1);
      expect(confirmRes.body.data.pendingToolCall).toBeNull();
      expect(confirmRes.body.data.reply.text).toBe(
        "Deactivated account 58-12345.",
      );
      expect(confirmRes.body.data.reply.revert).toMatchObject({
        toolName: "test_dangerous_action",
        beforeState: { wasActive: true },
        reverted: false,
      });
    } finally {
      unregisterAssistantTool("test_dangerous_action");
    }
  });

  test("Stage 8: trims context to 5 user + 5 assistant messages (10 total) and prevents cross-user access", async () => {
    const sessionId = "sess-rolling-10";

    for (let turn = 1; turn <= 7; turn += 1) {
      const res = await request(app)
        .post("/api/assistant")
        .set("Authorization", `Bearer ${tokenA}`)
        .send({ sessionId, message: `General question ${turn}` });

      expect(res.status).toBe(200);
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
    expect(messages).toHaveLength(10);
    expect(messages.filter((m) => m.role === "user")).toHaveLength(5);
    expect(messages.filter((m) => m.role === "assistant")).toHaveLength(5);
    expect(
      messages.filter((m) => m.role === "user").map((m) => m.content),
    ).toEqual([
      "General question 3",
      "General question 4",
      "General question 5",
      "General question 6",
      "General question 7",
    ]);
    expect(entries).toHaveLength(5);

    const intruder = await request(app)
      .post("/api/assistant")
      .set("Authorization", `Bearer ${tokenB}`)
      .send({ sessionId });
    expect(intruder.status).toBe(404);
  });

  test("Step 3: exposes tool parameter JSON schemas in getToolsForRole and feeds read-only tool results to Main Agent", async () => {
    const tools = getToolsForRole(Role.STUDENT);
    const themeTool = tools.find((t) => t.name === "change_theme");
    expect(themeTool.readOnly).toBe(false);
    expect(themeTool.parameters).toMatchObject({
      type: "object",
      properties: {
        theme: {
          type: "string",
          enum: ["espresso", "light", "sage", "dark"],
        },
      },
    });

    let readExecCount = 0;
    registerAssistantTool({
      name: "test_read_student_gpa",
      description: "Reads a student's GPA using active route context.",
      roles: [Role.ADVISOR, Role.COORDINATOR, Role.ADMINISTRATOR],
      danger: false,
      readOnly: true,
      kind: "BACKEND",
      parametersSchema: z.object({ studentId: z.string().optional() }),
      matchIntent: (msg, ctx) =>
        msg.includes("check gpa")
          ? { matched: true, args: { studentId: ctx?.studentId } }
          : null,
      execute: async ({ args }) => {
        readExecCount += 1;
        return {
          data: { studentId: args.studentId, gpa: 2.35 },
          replyText: `Student ${args.studentId} has a GPA of 2.35.`,
          mood: "ok",
        };
      },
    });

    try {
      const res = await request(app)
        .post("/api/assistant")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          sessionId: "sess-read-feed",
          message: "check gpa",
          context: {
            pathname: "/admin/students/58-12345",
            studentId: "58-12345",
            role: Role.ADMINISTRATOR,
          },
        });

      expect(res.status).toBe(200);
      expect(readExecCount).toBe(1);
      expect(res.body.data.dataMutated).toBe(false);
      expect(res.body.data.toolCall).toMatchObject({
        toolName: "test_read_student_gpa",
        readOnly: true,
        args: { studentId: "58-12345" },
      });
      expect(res.body.data.reply).toEqual({
        text: "Student 58-12345 has a GPA of 2.35.",
        mood: "ok",
      });
    } finally {
      unregisterAssistantTool("test_read_student_gpa");
    }
  });

  test("Step 4: sets dataMutated=true on backend writes/reverts and enforces assistant rate limit", async () => {
    registerAssistantTool({
      name: "test_write_tool",
      description: "Mutates backend state for dataMutated check.",
      roles: [Role.ADMINISTRATOR],
      danger: false,
      readOnly: false,
      kind: "BACKEND",
      matchIntent: (msg) =>
        msg.includes("run write test") ? { matched: true, args: {} } : null,
      captureSnapshot: () => ({ before: 1 }),
      revertSnapshot: () => ({ replyText: "Reverted write test.", mood: "ok" }),
      execute: async () => ({ replyText: "Write test done.", mood: "ok" }),
    });

    try {
      const writeRes = await request(app)
        .post("/api/assistant")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ sessionId: "sess-mutated", message: "run write test" });

      expect(writeRes.status).toBe(200);
      expect(writeRes.body.data.dataMutated).toBe(true);

      const snapshotId = writeRes.body.data.reply.revert.snapshotId;
      const revertRes = await request(app)
        .post("/api/assistant/revert")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ sessionId: "sess-mutated", snapshotId });

      expect(revertRes.status).toBe(200);
      expect(revertRes.body.data.dataMutated).toBe(true);
    } finally {
      unregisterAssistantTool("test_write_tool");
    }

    // Rate limiter test with tight limit=2
    const limitedApp = express();
    limitedApp.use(
      "/limited",
      (req, _res, next) => {
        req.user = { _id: "rate-user-1" };
        next();
      },
      createAssistantRateLimiter({ limit: 2, windowMs: 60_000 }),
      (_req, res) => res.json({ ok: true }),
    );
    limitedApp.use(errorMiddleware);

    expect((await request(limitedApp).post("/limited")).status).toBe(200);
    expect((await request(limitedApp).post("/limited")).status).toBe(200);
    const blocked = await request(limitedApp).post("/limited");
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("ASSISTANT_RATE_LIMITED");
  });

  test("Step 5: distinguishes brain-offline vs processing-error replies, exposes all role navigation routes, and explains role-restricted actions", async () => {
    // 1. Role navigation completeness
    const advisingPages = getNavigationPagesForUser(
      Role.STUDENT,
      StudentType.ADVISING,
    ).map((p) => p.to);
    expect(advisingPages).toEqual(
      expect.arrayContaining([
        "/student",
        "/student/courses",
        "/student/schedule",
        "/student/campus-map",
        "/student/academic-history",
        "/student/graduation-plan",
        "/student/transcript",
        "/student/preferences",
        "/student/advisor",
        "/student/financials",
        "/student/financials/extra-hours",
        "/notifications",
        "/profile",
      ]),
    );
    expect(
      getNavigationPagesForUser(Role.STUDENT, StudentType.NORMAL).map(
        (p) => p.to,
      ),
    ).toContain("/student/switch-groups");
    expect(
      getNavigationPagesForUser(Role.ADMINISTRATOR).map((p) => p.to),
    ).toContain("/admin/offerings");

    // 2. `navigate_to_page` executes for allowed pages and blocks unauthorized routes
    const navRes = await request(app)
      .post("/api/assistant")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        sessionId: "sess-nav-1",
        message: "Go to campus map",
      });
    expect(navRes.status).toBe(200);
    expect(navRes.body.data.toolCall).toMatchObject({
      toolName: "navigate_to_page",
      args: { to: "/student/campus-map", label: "Campus Map" },
    });
    expect(navRes.body.data.reply.link).toEqual({
      label: "Campus Map",
      to: "/student/campus-map",
    });

    expect(() =>
      authorizeAndValidateToolCall(studentA, "navigate_to_page", {
        to: "/admin/offerings",
      }),
    ).toThrow(/not permitted/i);

    // 3. Tool catalog exposes role-restricted actions with permittedForCurrentUser=false
    const studentCatalog = getToolCatalogForUser(Role.STUDENT);
    const deactivateEntry = studentCatalog.find(
      (item) => item.name === "set_student_account_status",
    );
    expect(deactivateEntry).toMatchObject({
      permittedForCurrentUser: false,
      roles: [Role.ADMINISTRATOR],
    });

    const roleRefusalRes = await request(app)
      .post("/api/assistant")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        sessionId: "sess-role-aware-refusal",
        message: "Please deactivate student account 91-10002",
      });
    expect(roleRefusalRes.status).toBe(200);
    expect(roleRefusalRes.body.data.toolCalls).toEqual([]);
    expect(roleRefusalRes.body.data.reply.text).toMatch(/exists in Jadwal/i);
    expect(roleRefusalRes.body.data.reply.text).toMatch(/Administrators/i);

    // 4. Error message distinction: INVALID_API_KEY -> BRAIN_OFFLINE_MESSAGE vs 429/bad JSON -> PROCESSING_ERROR_MESSAGE
    const originalApiKey = env.geminiApiKey;
    const originalFetch = global.fetch;
    try {
      env.geminiApiKey = "invalid-test-key";

      global.fetch = async () => ({
        ok: false,
        status: 400,
        text: async () =>
          JSON.stringify({
            error: {
              status: "INVALID_ARGUMENT",
              message: "API key not valid. Please pass a valid API key.",
            },
          }),
      });
      const invalidKeyRes = await request(app)
        .post("/api/assistant")
        .set("Authorization", `Bearer ${tokenA}`)
        .send({
          sessionId: "sess-invalid-key",
          message: "Can you tell how to create a new course offering?",
        });
      expect(invalidKeyRes.status).toBe(200);
      expect(invalidKeyRes.body.data.brainUnavailable).toBe(true);
      expect(invalidKeyRes.body.data.reply.text).toBe(BRAIN_OFFLINE_MESSAGE);

      global.fetch = async () => ({
        ok: false,
        status: 429,
        text: async () => "Too many requests",
      });
      const processingErrRes = await request(app)
        .post("/api/assistant")
        .set("Authorization", `Bearer ${tokenA}`)
        .send({
          sessionId: "sess-processing-err",
          message: "Can you tell how to create a new course offering?",
        });
      expect(processingErrRes.status).toBe(200);
      expect(processingErrRes.body.data.processingError).toBe(true);
      expect(processingErrRes.body.data.reply.text).toBe(
        PROCESSING_ERROR_MESSAGE,
      );

      // 5. Timeout handling: if Gemini stalls past timeoutMs, pipeline aborts and returns TIMEOUT_MESSAGE
      global.fetch = (_url, opts = {}) =>
        new Promise((_resolve, reject) => {
          opts.signal?.addEventListener(
            "abort",
            () => {
              const abortErr = new Error("Aborted");
              abortErr.name = "AbortError";
              reject(abortErr);
            },
            { once: true },
          );
        });
      const timedOutResult = await runAssistantPipeline({
        user: studentA,
        session: { context: {} },
        message: "Explain how graduation plans work",
        timeoutMs: 30,
      });
      expect(timedOutResult.timedOut).toBe(true);
      expect(timedOutResult.reply.content).toBe(TIMEOUT_MESSAGE);
      expect(timedOutResult.reply.mood).toBe("bad");

      // 6. `filter_page` tool: clear-filters intent, RBAC check, and filterKeys metadata
      const adminCoursesPage = getNavigationPagesForUser(
        Role.ADMINISTRATOR,
      ).find((p) => p.to === "/admin/courses");
      expect(adminCoursesPage?.filterKeys).toEqual(
        expect.arrayContaining(["search", "major", "semester"]),
      );

      expect(() =>
        authorizeAndValidateToolCall(studentA, "filter_page", {
          page: "/admin/students",
          filters: { major: ["CSEN"] },
        }),
      ).toThrow(/not permitted/i);

      const clearFilterRes = await request(app)
        .post("/api/assistant")
        .set("Authorization", `Bearer ${tokenA}`)
        .send({
          sessionId: "sess-filter-clear",
          message: "Clear filters on this page",
          context: { pathname: "/student/courses", role: Role.STUDENT },
        });
      expect(clearFilterRes.status).toBe(200);
      expect(clearFilterRes.body.data.toolCall).toMatchObject({
        toolName: "filter_page",
        args: { page: "/student/courses", clear: true },
      });
      expect(clearFilterRes.body.data.reply.text).toMatch(/Cleared filters/i);

      const semFilterRes = await request(app)
        .post("/api/assistant")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          sessionId: "sess-filter-sem10",
          message: "show me a list of semester 10 students",
          context: { pathname: "/admin/courses", role: Role.ADMINISTRATOR },
        });
      expect(semFilterRes.status).toBe(200);
      expect(semFilterRes.body.data.toolCall).toMatchObject({
        toolName: "filter_page",
        args: {
          page: "/admin/students",
          filters: { currentSemester: "10" },
        },
      });

      const typeSearchRes = await request(app)
        .post("/api/assistant")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          sessionId: "sess-type-61",
          message: "give me students whose id starts with 61-",
          context: { pathname: "/admin/courses", role: Role.ADMINISTRATOR },
        });
      expect(typeSearchRes.status).toBe(200);
      expect(typeSearchRes.body.data.toolCall).toMatchObject({
        toolName: "type_in_textbox",
        args: {
          page: "/admin/students",
          target: "search",
          text: "61-",
        },
      });
      expect(typeSearchRes.body.data.reply.link).toEqual({
        label: "Students",
        to: "/admin/students",
      });

      // 7. Frontend utility tools: `logout` (danger: true), `export_data` (PDF/CSV), `manage_popups`
      const logoutRes = await request(app)
        .post("/api/assistant")
        .set("Authorization", `Bearer ${tokenA}`)
        .send({ sessionId: "sess-logout", message: "Log out" });
      expect(logoutRes.status).toBe(200);
      expect(logoutRes.body.data.toolCall).toMatchObject({
        toolName: "logout",
        danger: true,
        kind: "FRONTEND",
      });

      const exportRes = await request(app)
        .post("/api/assistant")
        .set("Authorization", `Bearer ${tokenA}`)
        .send({
          sessionId: "sess-export",
          message: "Export my schedule as PDF",
          context: { pathname: "/student/schedule", role: Role.STUDENT },
        });
      expect(exportRes.status).toBe(200);
      expect(exportRes.body.data.toolCall).toMatchObject({
        toolName: "export_data",
        args: { format: "pdf", page: "/student/schedule" },
      });

      const popupsRes = await request(app)
        .post("/api/assistant")
        .set("Authorization", `Bearer ${tokenA}`)
        .send({ sessionId: "sess-popups", message: "Disable popups" });
      expect(popupsRes.status).toBe(200);
      expect(popupsRes.body.data.toolCall).toMatchObject({
        toolName: "manage_popups",
        args: { action: "disable" },
      });

      // 8. Sequential multi-action prompt: executes multiple tools in order
      const multiRes = await request(app)
        .post("/api/assistant")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          sessionId: "sess-multi-seq",
          message: "Switch to dark mode, go to students, and disable popups",
          context: { pathname: "/admin", role: Role.ADMINISTRATOR },
        });
      expect(multiRes.status).toBe(200);
      expect(multiRes.body.data.toolCalls.map((c) => c.toolName)).toEqual([
        "change_theme",
        "navigate_to_page",
        "manage_popups",
      ]);
      expect(multiRes.body.data.reply.text).toMatch(/Dark mode/i);
      expect(multiRes.body.data.reply.text).toMatch(/Students/i);
      expect(multiRes.body.data.reply.text).toMatch(/Disabled/i);

      // 9. Shared website context loaded once and covers all roles
      expect(Object.isFrozen(WEBSITE_CONTEXT)).toBe(true);
      expect(Object.keys(WEBSITE_CONTEXT.roles)).toEqual(
        expect.arrayContaining([
          Role.STUDENT,
          Role.ADVISOR,
          Role.COORDINATOR,
          Role.ADMINISTRATOR,
        ]),
      );
    } finally {
      env.geminiApiKey = originalApiKey;
      global.fetch = originalFetch;
    }
  });
});
