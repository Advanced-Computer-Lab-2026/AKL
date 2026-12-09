import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ASSISTANT_APPLY_FILTERS_EVENT,
  ASSISTANT_DATA_CHANGED_EVENT,
  ASSISTANT_PROCESSING_ERROR_MESSAGE,
  ASSISTANT_TIMEOUT_MESSAGE,
  ASSISTANT_UNAVAILABLE_MESSAGE,
  buildEntriesFromMessages,
  CHANGE_THEME_TOOL,
  EXPORT_DATA_TOOL,
  FILTER_PAGE_TOOL,
  LOGOUT_TOOL,
  MANAGE_POPUPS_TOOL,
  NAVIGATE_TO_PAGE_TOOL,
  TYPE_IN_TEXTBOX_TOOL,
  evaluateAssistantToolCall,
  executeToolCallsSequentially,
  extractAssistantRouteContext,
  fetchAssistantSession,
  getOrCreateAssistantSessionId,
  registerAssistantTool,
  resetAssistantSessionId,
  revertAssistantSnapshot,
  revertFrontendToolSnapshot,
  sendAssistantMessage,
  sendAssistantTurn,
  unregisterAssistantTool,
  type AssistantToolCallDescriptor,
} from "@/features/assistant";
import { assistantPages } from "@/features/assistant/pages";
import { AssistantPanel } from "@/features/assistant/components/AssistantPanel";
import { SpeechBubble } from "@/features/assistant/components/SpeechBubble";

describe("features/assistant pipeline, tools & revert button", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends { sessionId } only to /api/assistant and constructs chat entries", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            sessionId: "sess-123",
            userId: "user-1",
            title: "Where is my schedule?",
            maxMessagesPerRole: 5,
            maxContextWindow: 10,
            messages: [
              { role: "user", content: "Where is my schedule?" },
              {
                role: "assistant",
                content: "Open My Schedule.",
                mood: "ok",
                link: { label: "Open My Schedule", to: "/student/schedule" },
              },
            ],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { session, entries } = await fetchAssistantSession(
      "sess-123",
      "token-abc",
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/assistant",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ sessionId: "sess-123" }),
      }),
    );
    expect(session.sessionId).toBe("sess-123");
    expect(entries).toEqual([
      {
        id: 1,
        question: "Where is my schedule?",
        reply: {
          text: "Open My Schedule.",
          mood: "ok",
          link: { label: "Open My Schedule", to: "/student/schedule" },
        },
      },
    ]);
  });

  it("returns the fallback message when the AI pipeline has no LLM connected for general questions", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              sessionId: "sess-123",
              userId: "user-1",
              title: "Hello",
              maxMessagesPerRole: 5,
              maxContextWindow: 10,
              pipelineImplemented: false,
              messages: [],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    const reply = await sendAssistantMessage(
      "sess-123",
      "Can you build my schedule?",
      "token-abc",
    );

    expect(reply).toEqual({
      text: "I can't connect to my brain right now, please wait a moment",
      mood: "bad",
    });
    expect(reply.text).toBe(ASSISTANT_UNAVAILABLE_MESSAGE);
  });

  it("captures Stage 5 pre-change theme snapshot, executes change_theme, and reverts on Revert changes", async () => {
    let activePalette: "espresso" | "light" | "sage" | "dark" = "sage";
    const setPalette = vi.fn((next) => {
      activePalette = next;
    });

    expect(CHANGE_THEME_TOOL.danger).toBe(false);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              sessionId: "sess-theme",
              userId: "user-1",
              title: "Switch to dark mode",
              maxMessagesPerRole: 5,
              maxContextWindow: 10,
              pipelineImplemented: true,
              toolCall: {
                callId: "call-1",
                snapshotId: "snap-theme-1",
                toolName: "change_theme",
                args: { theme: "dark" },
                beforeState: { theme: "sage" },
                roles: ["STUDENT", "ADVISOR", "COORDINATOR", "ADMINISTRATOR"],
                danger: false,
                kind: "FRONTEND",
              },
              reply: {
                text: "Switched your theme to Dark mode.",
                mood: "ok",
              },
              messages: [],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    const turn = await sendAssistantTurn(
      "sess-theme",
      "Switch to dark mode",
      "token-abc",
    );

    const outcome = await evaluateAssistantToolCall(turn.toolCall!, {
      role: "STUDENT",
      token: "token-abc",
      palette: activePalette,
      setPalette,
    });

    expect(outcome.status).toBe("executed");
    expect(activePalette).toBe("dark");
    expect(outcome.status === "executed" && outcome.reply?.revert).toEqual({
      snapshotId: "snap-theme-1",
      toolName: "change_theme",
      kind: "FRONTEND",
      beforeState: { theme: "sage" },
      reverted: false,
    });

    // User clicks "Revert changes"
    const revertReply = await revertFrontendToolSnapshot(
      outcome.status === "executed" ? outcome.reply!.revert! : undefined!,
      {
        role: "STUDENT",
        token: "token-abc",
        palette: activePalette,
        setPalette,
      },
    );

    expect(activePalette).toBe("sage");
    expect(revertReply).toEqual({
      text: "Reverted your theme back to Sage sidebar.",
      mood: "ok",
    });
  });

  it("renders the 'Revert changes' button inside SpeechBubble and triggers onRevert when clicked", async () => {
    const onRevert = vi.fn();
    const user = userEvent.setup();
    const replyText = "Switched your theme to Dark mode.";

    render(
      <MemoryRouter>
        <SpeechBubble
          entries={[
            {
              id: 1,
              question: "Switch to dark mode",
              reply: {
                text: replyText,
                mood: "ok",
                revert: {
                  snapshotId: "snap-ui-1",
                  toolName: "change_theme",
                  kind: "FRONTEND",
                  beforeState: { theme: "espresso" },
                  reverted: false,
                },
              },
            },
          ]}
          revealed={replyText.length}
          isThinking={false}
          onLinkClick={vi.fn()}
          onRevert={onRevert}
        />
      </MemoryRouter>,
    );

    const revertBtn = screen.getByRole("button", { name: /revert changes/i });
    await user.click(revertBtn);

    expect(onRevert).toHaveBeenCalledWith({
      snapshotId: "snap-ui-1",
      toolName: "change_theme",
      kind: "FRONTEND",
      beforeState: { theme: "espresso" },
      reverted: false,
    });
  });

  it("automatically rolls back frontend state when a frontend tool throws abnormally", async () => {
    let stateValue = "INITIAL";

    registerAssistantTool({
      name: "test_flaky_fe",
      description: "Throws after partial mutation",
      roles: ["STUDENT"],
      danger: false,
      kind: "FRONTEND",
      captureSnapshot: () => ({ saved: stateValue }),
      revert: (before) => {
        stateValue = String(before.saved);
      },
      execute: () => {
        stateValue = "BROKEN";
        throw new Error("Boom");
      },
    });

    try {
      await expect(
        evaluateAssistantToolCall(
          {
            callId: "c1",
            toolName: "test_flaky_fe",
            args: {},
            roles: ["STUDENT"],
            danger: false,
            kind: "FRONTEND",
          },
          {
            role: "STUDENT",
            palette: "espresso",
            setPalette: vi.fn(),
          },
        ),
      ).rejects.toThrow("Boom");

      expect(stateValue).toBe("INITIAL");
    } finally {
      unregisterAssistantTool("test_flaky_fe");
    }
  });

  it("blocks unauthorized roles and defers `danger: true` tools until confirmed", async () => {
    const executeSpy = vi.fn().mockReturnValue({
      text: "Destructive action completed.",
      mood: "ok" as const,
    });

    registerAssistantTool({
      name: "test_danger_frontend_tool",
      description: "Test tool requiring confirmation popup",
      roles: ["ADMINISTRATOR"],
      danger: true,
      kind: "FRONTEND",
      execute: executeSpy,
    });

    try {
      const toolCall: AssistantToolCallDescriptor = {
        callId: "call-danger-fe",
        toolName: "test_danger_frontend_tool",
        args: {},
        roles: ["ADMINISTRATOR"],
        danger: true,
        kind: "FRONTEND",
      };

      // STUDENT blocked by `roles`
      const studentTry = await evaluateAssistantToolCall(toolCall, {
        role: "STUDENT",
        palette: "espresso",
        setPalette: vi.fn(),
      });
      expect(studentTry.status).toBe("forbidden");
      expect(executeSpy).not.toHaveBeenCalled();

      // ADMINISTRATOR deferred by `danger: true` until confirmed
      const adminCtx = {
        role: "ADMINISTRATOR" as const,
        palette: "espresso" as const,
        setPalette: vi.fn(),
      };
      const firstPass = await evaluateAssistantToolCall(toolCall, adminCtx);
      expect(firstPass.status).toBe("needs_confirmation");
      expect(executeSpy).not.toHaveBeenCalled();

      const confirmedPass = await evaluateAssistantToolCall(
        toolCall,
        adminCtx,
        { confirmed: true },
      );
      expect(confirmedPass.status).toBe("executed");
      expect(executeSpy).toHaveBeenCalledTimes(1);
    } finally {
      unregisterAssistantTool("test_danger_frontend_tool");
    }
  });

  it("pairs user and assistant messages cleanly via buildEntriesFromMessages", () => {
    const entries = buildEntriesFromMessages([
      { role: "user", content: "First question" },
      { role: "assistant", content: "First answer", mood: "ok" },
      { role: "user", content: "Unanswered question" },
    ]);

    expect(entries).toHaveLength(2);
  });

  it("extracts active route entity context (studentId, requestId, submissionId) from URLs", () => {
    expect(
      extractAssistantRouteContext("/advisor/students/58-12345/schedule"),
    ).toEqual({ studentId: "58-12345" });

    expect(
      extractAssistantRouteContext("/coordinator/students/55-4321"),
    ).toEqual({ studentId: "55-4321" });

    expect(
      extractAssistantRouteContext("/advisor/slot-changes/req-99"),
    ).toEqual({ requestId: "req-99" });

    expect(
      extractAssistantRouteContext("/coordinator/graduation-plans/sub-42"),
    ).toEqual({ submissionId: "sub-42" });
  });

  it("dispatches live page refresh event only when dataMutated is true", async () => {
    const refreshListener = vi.fn();
    window.addEventListener(ASSISTANT_DATA_CHANGED_EVENT, refreshListener);

    try {
      // Backend write -> dataMutated: true -> triggers refresh
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              success: true,
              data: {
                sessionId: "s1",
                userId: "u1",
                title: "Mutate",
                maxMessagesPerRole: 5,
                maxContextWindow: 10,
                pipelineImplemented: true,
                dataMutated: true,
                toolCall: {
                  callId: "c1",
                  toolName: "update_pref",
                  args: {},
                  roles: ["STUDENT"],
                  danger: false,
                  kind: "BACKEND",
                },
                reply: { text: "Updated.", mood: "ok" },
                messages: [],
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        ),
      );

      await sendAssistantTurn("s1", "update preference", "tok");
      expect(refreshListener).toHaveBeenCalledTimes(1);

      // Revert backend snapshot -> dataMutated: true -> triggers refresh again
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              success: true,
              data: {
                sessionId: "s1",
                userId: "u1",
                title: "Mutate",
                maxMessagesPerRole: 5,
                maxContextWindow: 10,
                pipelineImplemented: true,
                dataMutated: true,
                reply: { text: "Reverted.", mood: "ok" },
                messages: [],
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        ),
      );

      await revertAssistantSnapshot("s1", "snap-1", "tok");
      expect(refreshListener).toHaveBeenCalledTimes(2);
    } finally {
      window.removeEventListener(ASSISTANT_DATA_CHANGED_EVENT, refreshListener);
    }
  });

  it("renders 'New chat' button in AssistantPanel and resets sessionId in storage", async () => {
    const firstId = getOrCreateAssistantSessionId("user-42");
    const nextId = resetAssistantSessionId("user-42");
    expect(nextId).toBeTruthy();
    expect(nextId).not.toBe(firstId);

    const onNewChat = vi.fn();
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <AssistantPanel
          id="panel-test"
          isOpen
          mascotRef={{ current: null }}
          inputRef={{ current: null }}
          mascotBoxRef={{ current: null }}
          entries={[]}
          revealed={0}
          isThinking={false}
          suggestions={[{ label: "Help", question: "What can you do?" }]}
          onAsk={vi.fn()}
          onNewChat={onNewChat}
          onClose={vi.fn()}
        />
      </MemoryRouter>,
    );

    const newChatBtn = screen.getByRole("button", { name: /new chat/i });
    await user.click(newChatBtn);
    expect(onNewChat).toHaveBeenCalledTimes(1);
  });

  it("distinguishes processing errors from brain/server unavailability and supports navigate_to_page", async () => {
    // 1. 4xx or missing reply -> "sorry, can't process the reply"
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ success: false, error: { message: "Bad request" } }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );
    const procErrTurn = await sendAssistantTurn("s-err", "hello", "tok");
    expect(procErrTurn.reply.text).toBe(ASSISTANT_PROCESSING_ERROR_MESSAGE);
    expect(procErrTurn.reply.mood).toBe("bad");

    // 2. brainUnavailable: true -> "I can't connect to my brain right now, please wait a moment"
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              sessionId: "s-err",
              userId: "u1",
              title: "hello",
              maxMessagesPerRole: 5,
              maxContextWindow: 10,
              pipelineImplemented: false,
              brainUnavailable: true,
              reply: { text: ASSISTANT_UNAVAILABLE_MESSAGE, mood: "bad" },
              messages: [],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );
    const offlineTurn = await sendAssistantTurn("s-err", "hello", "tok");
    expect(offlineTurn.reply.text).toBe(ASSISTANT_UNAVAILABLE_MESSAGE);

    // 3. Advising student pages include Advisor & Extra Hours, and navigate_to_page navigates cleanly
    const advisingRoutes = assistantPages("STUDENT", "ADVISING").map(
      (p) => p.to,
    );
    expect(advisingRoutes).toEqual(
      expect.arrayContaining([
        "/student/advisor",
        "/student/financials/extra-hours",
      ]),
    );

    const navigateSpy = vi.fn();
    const navOutcome = await evaluateAssistantToolCall(
      {
        callId: "call-nav-1",
        toolName: NAVIGATE_TO_PAGE_TOOL.name,
        args: { to: "/student/advisor" },
        roles: ["STUDENT", "ADVISOR", "COORDINATOR", "ADMINISTRATOR"],
        danger: false,
        kind: "FRONTEND",
      },
      {
        role: "STUDENT",
        studentType: "ADVISING",
        palette: "espresso",
        setPalette: vi.fn(),
        navigate: navigateSpy,
      },
    );
    expect(navOutcome.status).toBe("executed");
    expect(navigateSpy).toHaveBeenCalledWith("/student/advisor");

    // 4. Timeout handling -> stops waiting and returns "I can't seem to be able to do it, sorry"
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(
        (_url, init?: RequestInit) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener(
              "abort",
              () => reject(new DOMException("Aborted", "AbortError")),
              { once: true },
            );
          }),
      ),
    );
    const timedOutTurn = await sendAssistantTurn(
      "s-timeout",
      "hello",
      "tok",
      undefined,
      20,
    );
    expect(timedOutTurn.reply.text).toBe(ASSISTANT_TIMEOUT_MESSAGE);
    expect(timedOutTurn.reply.mood).toBe("bad");

    // 5. `filter_page` updates URL params, dispatches ASSISTANT_APPLY_FILTERS_EVENT, and blocks unauthorized pages
    const filterListener = vi.fn();
    window.addEventListener(ASSISTANT_APPLY_FILTERS_EVENT, filterListener);
    try {
      const filterNavSpy = vi.fn();
      const filterOutcome = await evaluateAssistantToolCall(
        {
          callId: "call-filter-1",
          toolName: FILTER_PAGE_TOOL.name,
          args: {
            page: "/admin/students",
            search: "Omar",
            filters: { major: ["CSEN"], onlyPendingWork: true },
          },
          roles: ["STUDENT", "ADVISOR", "COORDINATOR", "ADMINISTRATOR"],
          danger: false,
          kind: "FRONTEND",
        },
        {
          role: "ADMINISTRATOR",
          pathname: "/admin",
          palette: "espresso",
          setPalette: vi.fn(),
          navigate: filterNavSpy,
        },
      );
      expect(filterOutcome.status).toBe("executed");
      expect(filterNavSpy).toHaveBeenCalledWith(
        "/admin/students?q=Omar&major=CSEN&onlyPendingWork=true",
      );
      expect(filterListener).toHaveBeenCalledTimes(1);

      const forbiddenFilter = await evaluateAssistantToolCall(
        {
          callId: "call-filter-2",
          toolName: FILTER_PAGE_TOOL.name,
          args: { page: "/admin/students", search: "Omar" },
          roles: ["STUDENT", "ADVISOR", "COORDINATOR", "ADMINISTRATOR"],
          danger: false,
          kind: "FRONTEND",
        },
        {
          role: "STUDENT",
          pathname: "/student",
          palette: "espresso",
          setPalette: vi.fn(),
          navigate: vi.fn(),
        },
      );
      expect(forbiddenFilter.status).toBe("executed");
      if (forbiddenFilter.status === "executed") {
        expect(forbiddenFilter.reply?.mood).toBe("bad");
      }
    } finally {
      window.removeEventListener(
        ASSISTANT_APPLY_FILTERS_EVENT,
        filterListener,
      );
    }

    // 6. `type_in_textbox` navigates with `?q=61-` and types into matching DOM inputs
    const searchInput = document.createElement("input");
    searchInput.type = "search";
    searchInput.placeholder = "Search students";
    document.body.appendChild(searchInput);
    const typeNavSpy = vi.fn();
    try {
      const typeOutcome = await evaluateAssistantToolCall(
        {
          callId: "call-type-1",
          toolName: TYPE_IN_TEXTBOX_TOOL.name,
          args: {
            page: "/admin/students",
            target: "search",
            text: "61-",
          },
          roles: ["STUDENT", "ADVISOR", "COORDINATOR", "ADMINISTRATOR"],
          danger: false,
          kind: "FRONTEND",
        },
        {
          role: "ADMINISTRATOR",
          pathname: "/admin/courses",
          palette: "espresso",
          setPalette: vi.fn(),
          navigate: typeNavSpy,
        },
      );
      expect(typeOutcome.status).toBe("executed");
      expect(typeNavSpy).toHaveBeenCalledWith("/admin/students?q=61-");
      expect(searchInput.value).toBe("61-");
    } finally {
      searchInput.remove();
    }

    // 7. `logout` (requires confirmation), `export_data` (clicks export button), `manage_popups` (disables popups)
    const logoutSpy = vi.fn();
    const logoutPrompt = await evaluateAssistantToolCall(
      {
        callId: "call-logout-1",
        toolName: LOGOUT_TOOL.name,
        args: {},
        roles: ["STUDENT", "ADVISOR", "COORDINATOR", "ADMINISTRATOR"],
        danger: true,
        kind: "FRONTEND",
      },
      {
        role: "STUDENT",
        palette: "espresso",
        setPalette: vi.fn(),
        logout: logoutSpy,
      },
    );
    expect(logoutPrompt.status).toBe("needs_confirmation");
    expect(logoutSpy).not.toHaveBeenCalled();

    const exportBtn = document.createElement("button");
    exportBtn.textContent = "Export CSV";
    const exportClickSpy = vi.fn();
    exportBtn.addEventListener("click", exportClickSpy);
    document.body.appendChild(exportBtn);
    try {
      const exportOutcome = await evaluateAssistantToolCall(
        {
          callId: "call-export-1",
          toolName: EXPORT_DATA_TOOL.name,
          args: { format: "csv" },
          roles: ["STUDENT", "ADVISOR", "COORDINATOR", "ADMINISTRATOR"],
          danger: false,
          kind: "FRONTEND",
        },
        {
          role: "ADMINISTRATOR",
          pathname: "/admin/finance/extra-hours-financial-records",
          palette: "espresso",
          setPalette: vi.fn(),
        },
      );
      expect(exportOutcome.status).toBe("executed");
      expect(exportClickSpy).toHaveBeenCalledTimes(1);
    } finally {
      exportBtn.remove();
    }

    const popupOutcome = await evaluateAssistantToolCall(
      {
        callId: "call-popups-1",
        toolName: MANAGE_POPUPS_TOOL.name,
        args: { action: "disable" },
        roles: ["STUDENT", "ADVISOR", "COORDINATOR", "ADMINISTRATOR"],
        danger: false,
        kind: "FRONTEND",
      },
      {
        role: "STUDENT",
        palette: "espresso",
        setPalette: vi.fn(),
      },
    );
    expect(popupOutcome.status).toBe("executed");
    expect(window.localStorage.getItem("jadwal-notification-popups")).toBe(
      "false",
    );

    // 8. Sequential multi-action execution
    const seqSetPalette = vi.fn();
    const seqNavigate = vi.fn();
    const seqOutcome = await executeToolCallsSequentially(
      [
        {
          callId: "seq-1",
          toolName: CHANGE_THEME_TOOL.name,
          args: { theme: "dark" },
          roles: ["STUDENT", "ADVISOR", "COORDINATOR", "ADMINISTRATOR"],
          danger: false,
          kind: "FRONTEND",
        },
        {
          callId: "seq-2",
          toolName: NAVIGATE_TO_PAGE_TOOL.name,
          args: { to: "/admin/students", label: "Students" },
          roles: ["STUDENT", "ADVISOR", "COORDINATOR", "ADMINISTRATOR"],
          danger: false,
          kind: "FRONTEND",
        },
        {
          callId: "seq-3",
          toolName: MANAGE_POPUPS_TOOL.name,
          args: { action: "enable" },
          roles: ["STUDENT", "ADVISOR", "COORDINATOR", "ADMINISTRATOR"],
          danger: false,
          kind: "FRONTEND",
        },
      ],
      {
        role: "ADMINISTRATOR",
        pathname: "/admin",
        palette: "espresso",
        setPalette: seqSetPalette,
        navigate: seqNavigate,
      },
    );
    expect(seqOutcome.status).toBe("executed");
    expect(seqSetPalette).toHaveBeenCalledWith("dark");
    expect(seqNavigate).toHaveBeenCalledWith("/admin/students");
    expect(window.localStorage.getItem("jadwal-notification-popups")).toBe(
      "true",
    );
  });
});
