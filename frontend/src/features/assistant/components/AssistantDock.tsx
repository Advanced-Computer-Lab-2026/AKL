import * as React from "react";
import { useLocation, useNavigate, useParams } from "react-router";

import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { usePalette } from "@/hooks/usePalette";
import type { Role, StudentProfile } from "@/lib/auth-types";
import { KHANA_HUM_MS, type KhanaInstance } from "@/lib/khana";
import { getNotificationPopupsEnabled } from "@/lib/preferences";
import { cn } from "@/lib/utils";

import {
  confirmAssistantToolCall,
  fetchAssistantSession,
  getOrCreateAssistantSessionId,
  resetAssistantSessionId,
  revertAssistantSnapshot,
  sendAssistantTurn,
} from "../api";
import { extractAssistantRouteContext } from "../context";
import {
  CHECK_IN_QUESTION,
  checkInReply,
  glanceReply,
  loadGlance,
} from "../glance";
import { useAssistantChat } from "../hooks/useAssistantChat";
import { useHasNews } from "../hooks/useHasNews";
import { useHeroFlight } from "../hooks/useHeroFlight";
import { useMorph } from "../hooks/useMorph";
import { useQuickActions } from "../hooks/useQuickActions";
import { assistantPages, suggestionsFor } from "../pages";
import { greetingFor } from "../replies";
import {
  evaluateAssistantToolCall,
  executeToolCallsSequentially,
  revertFrontendToolSnapshot,
  type AssistantToolCallDescriptor,
  type AssistantToolConfirmation,
} from "../tools";
import type { AssistantRevertInfo } from "../types";
import { AssistantPanel } from "./AssistantPanel";

/** Words that open No'ta's break menu instead of going to the AI. */
const ACTIVITY_REQUEST =
  /\b(play(ing)?|games?|breath(e|ing)?|relax|calm( me)? down|stressed|anxious|overwhelmed)\b/i;
/** "What needs me?", "anything need my attention?": answered with the check-in. */
const NEEDS_ME_REQUEST =
  /\b(what|anything|something)\b.*\bneeds? (me|my attention)\b/i;
/** No'ta asks to check in once per sign-in, even when an old chat is restored. */
const CHECK_IN_KEY = "jadwal.notta.checkedIn";
import { NottaLauncher } from "./NottaLauncher";

interface AssistantDockProps {
  role: Role;
  studentType?: StudentProfile["studentType"];
  firstName: string;
}

interface PendingToolConfirmationState {
  toolCall: AssistantToolCallDescriptor;
  confirmation: AssistantToolConfirmation;
  remainingCalls?: AssistantToolCallDescriptor[];
}

/** Delay before the input takes focus, so it lands after the panel stops being inert. */
const FOCUS_DELAY_MS = 120;

/**
 * The "Ask No'ta" pill in the bottom corner, which morphs into the assistant
 * panel: one box grows from the pill to the panel and back, No'ta flies out of
 * the little face into the panel (and back), and the panel's parts arrive one
 * after another. Whichever look is showing sits in the box's flow and sets its
 * size; the other is laid over it and faded. The panel (and No'ta's animation
 * loop) is created on first open.
 */
export function AssistantDock({
  role,
  studentType,
  firstName,
}: AssistantDockProps) {
  const panelId = React.useId();
  const [isOpen, setIsOpen] = React.useState(false);
  const [hasOpened, setHasOpened] = React.useState(false);
  const [pendingConfirmation, setPendingConfirmation] =
    React.useState<PendingToolConfirmationState | null>(null);
  const [isConfirmingTool, setIsConfirmingTool] = React.useState(false);
  const [toolConfirmError, setToolConfirmError] = React.useState<string | null>(
    null,
  );
  const [revertingSnapshotId, setRevertingSnapshotId] = React.useState<
    string | null
  >(null);
  const boxRef = React.useRef<HTMLDivElement>(null);
  const mascotRef = React.useRef<KhanaInstance | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const launcherRef = React.useRef<HTMLButtonElement>(null);
  const faceRef = React.useRef<SVGSVGElement>(null);
  const mascotBoxRef = React.useRef<HTMLDivElement>(null);
  const shouldFocusLauncher = React.useRef(false);
  const { token, user, logout } = useAuth();
  const { palette, setPalette } = usePalette();
  const { pathname, search } = useLocation();
  const isChatOpen = /^\/messages\/[^/]+/.test(pathname);
  const navigate = useNavigate();
  const routeParams = useParams();
  const routeContext = React.useMemo(
    () => extractAssistantRouteContext(pathname, routeParams),
    [pathname, routeParams],
  );
  const [sessionId, setSessionId] = React.useState(() =>
    getOrCreateAssistantSessionId(user?.id),
  );
  React.useEffect(() => {
    setSessionId(getOrCreateAssistantSessionId(user?.id));
  }, [user?.id]);
  const hasInteractedRef = React.useRef(false);
  const captureMorph = useMorph(boxRef, isOpen);
  useHeroFlight(faceRef, mascotBoxRef, isOpen);
  const {
    entries,
    isThinking,
    revealed,
    say,
    ask,
    stop,
    hydrate,
    appendReply,
    markSnapshotReverted,
  } = useAssistantChat({
    mascotRef,
  });
  const { hasNews, markSeen } = useHasNews({
    isOpen,
    hasOpened,
    entryCount: entries.length,
  });
  const pages = React.useMemo(
    () => assistantPages(role, studentType),
    [role, studentType],
  );
  const {
    actions: quickActions,
    fromActivity: quickActionsFromActivity,
    recordQuestion,
  } = useQuickActions(user?.id, pages, pathname);

  const toolContext = React.useMemo(
    () => ({
      role,
      studentType,
      token,
      pathname,
      palette,
      setPalette,
      navigate,
      logout,
    }),
    [role, studentType, token, pathname, palette, setPalette, navigate, logout],
  );

  React.useEffect(() => {
    if (!isOpen) {
      if (shouldFocusLauncher.current) launcherRef.current?.focus();
      shouldFocusLauncher.current = false;
      return undefined;
    }
    const t = window.setTimeout(
      () => inputRef.current?.focus(),
      FOCUS_DELAY_MS,
    );
    return () => window.clearTimeout(t);
  }, [isOpen]);

  React.useEffect(() => {
    const mascot = mascotRef.current;
    if (isOpen && mascot && mascot.mode !== "think") mascot.hum();
  }, [isOpen]);

  function hasCheckedIn() {
    try {
      return sessionStorage.getItem(CHECK_IN_KEY) === user?.id;
    } catch {
      return false;
    }
  }

  function markCheckedIn() {
    try {
      if (user?.id) sessionStorage.setItem(CHECK_IN_KEY, user.id);
    } catch {
      // Private mode: No'ta may just ask again next time.
    }
  }

  /** The greeting, ending with No'ta's offer to check what needs the user. */
  function greeting() {
    markCheckedIn();
    const hello = greetingFor(firstName);
    return { ...checkInReply(`${hello.text}\n\n${CHECK_IN_QUESTION}`), mood: hello.mood };
  }

  /** Looks up what's waiting for the user while No'ta thinks, then lists it. */
  function checkWhatNeedsMe(question: string) {
    void ask(question, async () => {
      if (!token) {
        return { text: "Sign in again and I'll check for you.", mood: "bad" };
      }
      return glanceReply(await loadGlance(token, role, studentType));
    });
  }

  function handleCheckIn(yes: boolean) {
    hasInteractedRef.current = true;
    if (yes) {
      checkWhatNeedsMe("Yes, check what needs me");
      return;
    }
    say("No thanks", {
      text: 'Okay! Ask me "what needs me?" whenever you want me to check.',
      mood: "plain",
    });
  }

  function handleOpen() {
    captureMorph();
    setIsOpen(true);
    if (!hasOpened) {
      setHasOpened(true);
      const openedAt = Date.now();
      void fetchAssistantSession(sessionId, token)
        .then(async ({ session, entries: storedEntries }) => {
          if (hasInteractedRef.current) return;
          if (session.pendingToolCall) {
            const outcome = await evaluateAssistantToolCall(
              session.pendingToolCall,
              toolContext,
            );
            if (outcome.status === "needs_confirmation") {
              setPendingConfirmation({
                toolCall: outcome.toolCall,
                confirmation: outcome.confirmation,
              });
            }
          }
          if (storedEntries.length > 0) {
            hydrate(storedEntries);
            if (!hasCheckedIn()) {
              markCheckedIn();
              say(null, checkInReply(), KHANA_HUM_MS);
            }
            return;
          }
          const remainingHum = Math.max(
            0,
            KHANA_HUM_MS - (Date.now() - openedAt),
          );
          say(null, greeting(), remainingHum);
        })
        .catch(() => {
          if (hasInteractedRef.current) return;
          const remainingHum = Math.max(
            0,
            KHANA_HUM_MS - (Date.now() - openedAt),
          );
          say(null, greeting(), remainingHum);
        });
    }
  }

  function handleClose() {
    captureMorph();
    setIsOpen(false);
    markSeen();
    shouldFocusLauncher.current = true;
  }

  function handleAsk(question: string) {
    const text = question.trim();
    if (!text) return;
    hasInteractedRef.current = true;
    // Asking something new drops a change still waiting for confirmation;
    // the server replaces it on this turn too.
    setPendingConfirmation(null);
    setToolConfirmError(null);
    recordQuestion(text);
    if (NEEDS_ME_REQUEST.test(text)) {
      checkWhatNeedsMe(text);
      return;
    }
    if (ACTIVITY_REQUEST.test(text)) {
      void ask(text, async () => ({
        text: "Taking a break? What would you like to do?",
        mood: "ok",
        activity: "break",
      }));
      return;
    }
    void ask(text, async (signal) => {
      const turn = await sendAssistantTurn(
        sessionId,
        text,
        token,
        {
          pathname,
          search,
          ...routeContext,
          role,
          palette,
          popupsDisabled: !getNotificationPopupsEnabled(),
          ...(studentType ? { studentType } : {}),
        },
        undefined,
        signal,
      );

      if (turn.aborted) {
        return turn.reply;
      }

      const calls =
        turn.toolCalls && turn.toolCalls.length > 0
          ? turn.toolCalls
          : turn.toolCall
            ? [turn.toolCall]
            : [];

      if (calls.length === 0) {
        return turn.reply;
      }

      const outcome = await executeToolCallsSequentially(calls, toolContext);

      if (outcome.status === "forbidden") {
        return outcome.reply;
      }

      if (outcome.status === "needs_confirmation") {
        setToolConfirmError(null);
        setPendingConfirmation({
          toolCall: outcome.toolCall,
          confirmation: outcome.confirmation,
          remainingCalls: outcome.remainingCalls,
        });
        if (outcome.completedReplies.length > 0) {
          return {
            text: outcome.completedReplies.map((r) => r.text).join(" "),
            mood: "ok",
          };
        }
        return turn.reply;
      }

      if (outcome.reply) {
        return {
          text: turn.reply?.text || outcome.reply.text,
          mood: turn.reply?.mood ?? outcome.reply.mood,
          ...(turn.reply?.link || outcome.reply.link
            ? { link: turn.reply?.link ?? outcome.reply.link }
            : {}),
          ...(turn.reply?.links
            ? { links: turn.reply.links }
            : outcome.reply.link
              ? { links: [outcome.reply.link] }
              : {}),
          ...(turn.reply?.revert || outcome.reply.revert
            ? { revert: turn.reply?.revert ?? outcome.reply.revert }
            : {}),
        };
      }

      return turn.reply;
    });
  }

  async function resumeQueuedCalls(
    remainingCalls?: AssistantToolCallDescriptor[],
  ) {
    if (!remainingCalls || remainingCalls.length === 0) return;
    const outcome = await executeToolCallsSequentially(
      remainingCalls,
      toolContext,
    );
    if (outcome.status === "forbidden") {
      appendReply(outcome.reply);
    } else if (outcome.status === "needs_confirmation") {
      setPendingConfirmation({
        toolCall: outcome.toolCall,
        confirmation: outcome.confirmation,
        remainingCalls: outcome.remainingCalls,
      });
    } else if (outcome.reply) {
      appendReply(outcome.reply);
    }
  }

  async function handleConfirmTool() {
    if (!pendingConfirmation) return;
    setIsConfirmingTool(true);
    setToolConfirmError(null);
    const { toolCall, remainingCalls } = pendingConfirmation;

    try {
      if (toolCall.kind === "FRONTEND") {
        const outcome = await evaluateAssistantToolCall(toolCall, toolContext, {
          confirmed: true,
        });
        setPendingConfirmation(null);
        if (outcome.reply) {
          appendReply(outcome.reply);
        }
        await resumeQueuedCalls(remainingCalls);
      } else {
        const reply = await confirmAssistantToolCall(
          sessionId,
          toolCall.callId,
          true,
          token,
        );
        setPendingConfirmation(null);
        appendReply(reply);
        await resumeQueuedCalls(remainingCalls);
      }
    } catch (err) {
      // 409: the server no longer holds this action (a newer question
      // replaced it, or it already ran), so the buttons go away.
      if (err instanceof ApiError && err.status === 409) {
        setPendingConfirmation(null);
        appendReply({ text: err.message, mood: "plain" });
        return;
      }
      setToolConfirmError(
        err instanceof Error
          ? err.message
          : "Couldn't complete this action. Please try again.",
      );
    } finally {
      setIsConfirmingTool(false);
    }
  }

  async function handleCancelTool() {
    if (!pendingConfirmation || isConfirmingTool) return;
    const { toolCall, remainingCalls } = pendingConfirmation;
    setPendingConfirmation(null);
    setToolConfirmError(null);

    if (toolCall.kind === "BACKEND") {
      try {
        const reply = await confirmAssistantToolCall(
          sessionId,
          toolCall.callId,
          false,
          token,
        );
        appendReply(reply);
        await resumeQueuedCalls(remainingCalls);
        return;
      } catch {
        // Fall back to local cancellation message
      }
    }
    appendReply({ text: "Okay, I cancelled that action.", mood: "plain" });
    await resumeQueuedCalls(remainingCalls);
  }

  async function handleRevertChanges(revertInfo: AssistantRevertInfo) {
    if (revertingSnapshotId) return;
    setRevertingSnapshotId(revertInfo.snapshotId);
    try {
      if (revertInfo.kind === "FRONTEND") {
        const localReply = await revertFrontendToolSnapshot(
          revertInfo,
          toolContext,
        );
        // Sync revert status to the backend session snapshot as well
        await revertAssistantSnapshot(
          sessionId,
          revertInfo.snapshotId,
          token,
        ).catch(() => {});
        markSnapshotReverted(revertInfo.snapshotId);
        appendReply(localReply);
      } else {
        const { reply } = await revertAssistantSnapshot(
          sessionId,
          revertInfo.snapshotId,
          token,
        );
        markSnapshotReverted(revertInfo.snapshotId);
        appendReply(reply);
      }
    } catch (err) {
      appendReply({
        text:
          err instanceof Error
            ? err.message
            : "Couldn't revert those changes right now.",
        mood: "bad",
      });
    } finally {
      setRevertingSnapshotId(null);
    }
  }

  function handleNewChat() {
    hasInteractedRef.current = false;
    setPendingConfirmation(null);
    setToolConfirmError(null);
    const freshSessionId = resetAssistantSessionId(user?.id);
    setSessionId(freshSessionId);
    hydrate([]);
    say(null, greeting(), 0);
    inputRef.current?.focus();
  }

  return (
    <>
      <aside
        aria-label="Assistant"
        className={cn(
          "pointer-events-none fixed end-4 bottom-4 z-40 max-sm:end-2 max-sm:bottom-2 print:hidden",
          // An open chat on a phone has its send button where the launcher sits.
          !isOpen && isChatOpen && "max-lg:hidden",
        )}
      >
        <div
          ref={boxRef}
          className={cn(
            "pointer-events-auto relative flex flex-col items-end justify-end overflow-hidden border bg-(--notta-stage) shadow-xl",
            isOpen
              ? "rounded-2xl border-border"
              : "rounded-[1.625rem] border-border/70 transition-transform duration-(--motion-fast) hover:-translate-y-0.5 motion-reduce:transition-none",
          )}
        >
          {hasOpened && (
            <AssistantPanel
              id={panelId}
              isOpen={isOpen}
              className={isOpen ? "relative" : "absolute end-0 bottom-0"}
              mascotRef={mascotRef}
              inputRef={inputRef}
              mascotBoxRef={mascotBoxRef}
              entries={entries}
              revealed={revealed}
              isThinking={isThinking}
              suggestions={suggestionsFor(pages)}
              quickActions={quickActions}
              quickActionsFromActivity={quickActionsFromActivity}
              onAsk={handleAsk}
              onOpenPage={(to) => {
                handleClose();
                void navigate(to);
              }}
              onStop={stop}
              onNewChat={handleNewChat}
              onRevert={(rev) => void handleRevertChanges(rev)}
              revertingSnapshotId={revertingSnapshotId}
              pendingAction={
                pendingConfirmation
                  ? {
                      confirmLabel: pendingConfirmation.confirmation.confirmLabel,
                      confirmVariant:
                        pendingConfirmation.confirmation.confirmVariant ??
                        "destructive",
                      isBusy: isConfirmingTool,
                      error: toolConfirmError,
                      onConfirm: () => void handleConfirmTool(),
                      onCancel: () => void handleCancelTool(),
                    }
                  : null
              }
              onCheckIn={handleCheckIn}
              onClose={handleClose}
            />
          )}
          <NottaLauncher
            ref={launcherRef}
            faceRef={faceRef}
            isOpen={isOpen}
            hasNews={hasNews}
            panelId={panelId}
            onOpen={handleOpen}
            className={cn(
              "transition-opacity motion-reduce:transition-none",
              isOpen
                ? "pointer-events-none absolute end-0 bottom-0 opacity-0 duration-100"
                : "relative z-10 opacity-100 delay-200 duration-150",
            )}
          />
        </div>
      </aside>

    </>
  );
}
