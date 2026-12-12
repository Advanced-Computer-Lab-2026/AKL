import * as React from "react";

import type { KhanaInstance } from "@/lib/khana";

import type { AssistantReply, ChatEntry, ReplyMood } from "../types";

/** How long No'ta "thinks" before answering local/greeting messages. */
const THINK_MS = 1150;
/** Minimum thinking beat for async API requests so the animation feels smooth. */
const MIN_ASYNC_THINK_MS = 450;
/** Typing speed: two characters every TYPE_STEP_MS. */
const TYPE_STEP_MS = 22;
/** How long the happy pose lasts before No'ta settles back down. */
const HAPPY_HOLD_MS = 3200;
const WORRIED_HOLD_MS = 2600;

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface UseAssistantChatOptions {
  mascotRef: React.RefObject<KhanaInstance | null>;
}

/**
 * The conversation in No'ta's bubble: a thinking pause, then the reply typed out
 * while the mascot reacts to its mood. A new question cancels any pending reply.
 */
export function useAssistantChat({ mascotRef }: UseAssistantChatOptions) {
  const [entries, setEntries] = React.useState<ChatEntry[]>([]);
  const [isThinking, setIsThinking] = React.useState(false);
  const [revealed, setRevealed] = React.useState(0);
  const timers = React.useRef<number[]>([]);
  const nextId = React.useRef(0);
  const activeRequestId = React.useRef(0);
  const activeAbortRef = React.useRef<AbortController | null>(null);
  const activePendingEntryIdRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((t) => window.clearTimeout(t));
  }, []);

  const total = entries.at(-1)?.reply.text.length ?? 0;
  React.useEffect(() => {
    if (revealed >= total) return undefined;
    // Adaptive chunk size so both 1-sentence and multi-paragraph answers stream smoothly
    const step = Math.max(6, Math.ceil(total / 36));
    const t = window.setTimeout(
      () => setRevealed((r) => Math.min(total, r + step)),
      16,
    );
    return () => window.clearTimeout(t);
  }, [revealed, total]);

  function clearPendingTimers() {
    timers.current.splice(0).forEach((t) => window.clearTimeout(t));
  }

  function later(fn: () => void, ms: number) {
    timers.current.push(window.setTimeout(fn, ms));
  }

  function react(mood: ReplyMood) {
    const mascot = mascotRef.current;
    if (!mascot) return;
    if (mood === "ok") {
      mascot.success(HAPPY_HOLD_MS);
    } else if (mood === "bad") {
      mascot.wrong(WORRIED_HOLD_MS);
    } else {
      mascot.reset();
    }
  }

  function answer(question: string | null, reply: AssistantReply) {
    const id = nextId.current;
    nextId.current += 1;
    setIsThinking(false);
    setEntries((prev) => [...prev, { id, question, reply }]);
    setRevealed(prefersReducedMotion() ? reply.text.length : 0);
    react(reply.mood);
  }

  /**
   * Hydrates the chat log with entries fetched from `/api/assistant` (`{ sessionId }`),
   * revealing stored messages immediately without re-typing.
   */
  function hydrate(restored: readonly ChatEntry[]) {
    clearPendingTimers();
    activeRequestId.current += 1;
    setIsThinking(false);
    const normalized = restored.map((entry, idx) => ({
      ...entry,
      id: idx,
    }));
    nextId.current = normalized.length;
    setEntries(normalized);
    setRevealed(normalized.at(-1)?.reply.text.length ?? 0);
  }

  /**
   * Think, then answer synchronously (used for the initial greeting).
   */
  function say(
    question: string | null,
    reply: AssistantReply,
    startAfterMs = 0,
  ) {
    clearPendingTimers();
    activeRequestId.current += 1;
    later(() => {
      setIsThinking(true);
      mascotRef.current?.setMode("think");
      later(
        () => answer(question, reply),
        prefersReducedMotion() ? 0 : THINK_MS,
      );
    }, startAfterMs);
  }

  /**
   * Dispatches an async question through `/api/assistant` while No'ta thinks,
   * cancelling any stale in-flight request if the user asks something newer.
   */
  async function ask(
    question: string,
    requestReply: (signal: AbortSignal) => Promise<AssistantReply>,
  ) {
    clearPendingTimers();
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    const reqId = activeRequestId.current + 1;
    activeRequestId.current = reqId;

    const entryId = nextId.current;
    nextId.current += 1;
    activePendingEntryIdRef.current = entryId;

    setEntries((prev) => [
      ...prev,
      {
        id: entryId,
        question,
        reply: { text: "", mood: "plain" },
        pending: true,
      },
    ]);
    setIsThinking(true);
    mascotRef.current?.setMode("think");

    const minWait = prefersReducedMotion()
      ? Promise.resolve()
      : new Promise<void>((resolve) => {
          later(resolve, MIN_ASYNC_THINK_MS);
        });

    const [reply] = await Promise.all([requestReply(controller.signal), minWait]);
    if (activeRequestId.current !== reqId) return;

    activeAbortRef.current = null;
    activePendingEntryIdRef.current = null;
    setIsThinking(false);
    setEntries((prev) =>
      prev.map((entry) =>
        entry.id === entryId ? { id: entryId, question, reply } : entry,
      ),
    );
    setRevealed(prefersReducedMotion() ? reply.text.length : 0);
    react(reply.mood);
  }

  /** Stops an in-flight generation immediately and updates the pending bubble. */
  function stop() {
    clearPendingTimers();
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    activeRequestId.current += 1;
    const pendingId = activePendingEntryIdRef.current;
    activePendingEntryIdRef.current = null;
    setIsThinking(false);
    mascotRef.current?.reset();

    if (pendingId !== null) {
      const stoppedReply: AssistantReply = {
        text: "Stopped generating.",
        mood: "plain",
      };
      setEntries((prev) =>
        prev.map((entry) =>
          entry.id === pendingId ? { ...entry, pending: false, reply: stoppedReply } : entry,
        ),
      );
      setRevealed(stoppedReply.text.length);
    }
  }

  /** Appends an immediate follow-up reply (e.g. after confirming/cancelling a `danger: true` tool popup). */
  function appendReply(reply: AssistantReply) {
    clearPendingTimers();
    answer(null, reply);
  }

  /** Marks a specific Stage 5 snapshot as reverted in the rendered chat entries. */
  function markSnapshotReverted(snapshotId: string) {
    setEntries((prev) =>
      prev.map((entry) =>
        entry.reply.revert?.snapshotId === snapshotId
          ? {
              ...entry,
              reply: {
                ...entry.reply,
                revert: { ...entry.reply.revert, reverted: true },
              },
            }
          : entry,
      ),
    );
  }

  return {
    entries,
    isThinking,
    revealed,
    say,
    ask,
    stop,
    hydrate,
    appendReply,
    markSnapshotReverted,
  };
}
