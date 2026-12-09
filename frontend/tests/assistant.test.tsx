import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ASSISTANT_UNAVAILABLE_MESSAGE,
  buildEntriesFromMessages,
  CHANGE_THEME_TOOL,
  evaluateAssistantToolCall,
  fetchAssistantSession,
  registerAssistantTool,
  revertFrontendToolSnapshot,
  sendAssistantMessage,
  sendAssistantTurn,
  unregisterAssistantTool,
  type AssistantToolCallDescriptor,
} from "@/features/assistant";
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
});
