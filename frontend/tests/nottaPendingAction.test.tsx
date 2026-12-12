import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { SpeechBubble } from "@/features/assistant/components/SpeechBubble";
import type { ChatEntry, PendingActionPrompt } from "@/features/assistant/types";

const ASK = "Before I do this, please confirm: I'm about to approve Dina Khalil's latest extra-hours request.";

const entries: ChatEntry[] = [
  { id: 1, question: "what's pending?", reply: { text: "Two extra-hours requests.", mood: "ok" } },
  { id: 2, question: "approve Dina's", reply: { text: ASK, mood: "plain" } },
];

function prompt(overrides: Partial<PendingActionPrompt> = {}): PendingActionPrompt {
  return {
    confirmLabel: "Approve",
    confirmVariant: "default",
    isBusy: false,
    error: null,
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
    ...overrides,
  };
}

function renderBubble(pendingAction: PendingActionPrompt | null, isThinking = false) {
  return render(
    <MemoryRouter>
      <SpeechBubble
        entries={entries}
        revealed={ASK.length}
        isThinking={isThinking}
        onLinkClick={() => {}}
        pendingAction={pendingAction}
      />
    </MemoryRouter>,
  );
}

describe("No'ta asks before changing anything", () => {
  it("shows Confirm and Cancel once, under the reply that asks", async () => {
    const pending = prompt();
    renderBubble(pending);

    expect(screen.getAllByRole("button", { name: "Approve" })).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(pending.onConfirm).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(pending.onCancel).toHaveBeenCalledTimes(1);
  });

  it("has no buttons when nothing is waiting", () => {
    renderBubble(null);
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("hides the buttons while No'ta is thinking about a new question", () => {
    renderBubble(prompt(), true);
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  });

  it("locks both buttons while the change runs and shows errors", () => {
    renderBubble(prompt({ isBusy: true, error: "Couldn't reach Jadwal." }));
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Working…" }).disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Cancel" }).disabled).toBe(true);
    expect(screen.getByRole("alert").textContent).toBe("Couldn't reach Jadwal.");
  });
});
