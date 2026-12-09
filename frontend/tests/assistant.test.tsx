import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ASSISTANT_UNAVAILABLE_MESSAGE,
  buildEntriesFromMessages,
  fetchAssistantSession,
  sendAssistantMessage,
} from "@/features/assistant";

describe("features/assistant/api", () => {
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

  it("returns the fallback message when the AI pipeline is not implemented yet", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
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
    );
    vi.stubGlobal("fetch", fetchMock);

    const reply = await sendAssistantMessage(
      "sess-123",
      "Can you build my schedule?",
      "token-abc",
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/assistant",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          sessionId: "sess-123",
          message: "Can you build my schedule?",
        }),
      }),
    );
    expect(reply).toEqual({
      text: "I can't connect to my brain right now, please wait a moment",
      mood: "bad",
    });
    expect(reply.text).toBe(ASSISTANT_UNAVAILABLE_MESSAGE);
  });

  it("returns the fallback message when /api/assistant cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    const reply = await sendAssistantMessage("sess-123", "Hello?", "token-abc");
    expect(reply).toEqual({
      text: "I can't connect to my brain right now, please wait a moment",
      mood: "bad",
    });
  });

  it("pairs user and assistant messages cleanly via buildEntriesFromMessages", () => {
    const entries = buildEntriesFromMessages([
      { role: "user", content: "First question" },
      { role: "assistant", content: "First answer", mood: "ok" },
      { role: "user", content: "Unanswered question" },
    ]);

    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      question: "First question",
      reply: { text: "First answer", mood: "ok" },
    });
    expect(entries[1]).toMatchObject({
      question: "Unanswered question",
      reply: { text: ASSISTANT_UNAVAILABLE_MESSAGE, mood: "bad" },
    });
  });
});
