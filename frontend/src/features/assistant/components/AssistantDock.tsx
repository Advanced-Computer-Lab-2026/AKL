import * as React from "react";
import { useLocation } from "react-router";

import { useAuth } from "@/hooks/useAuth";
import type { Role, StudentProfile } from "@/lib/auth-types";
import { KHANA_HUM_MS, type KhanaInstance } from "@/lib/khana";
import { cn } from "@/lib/utils";

import {
  fetchAssistantSession,
  getOrCreateAssistantSessionId,
  sendAssistantMessage,
} from "../api";
import { useAssistantChat } from "../hooks/useAssistantChat";
import { useHasNews } from "../hooks/useHasNews";
import { useHeroFlight } from "../hooks/useHeroFlight";
import { useMorph } from "../hooks/useMorph";
import { assistantPages, suggestionsFor } from "../pages";
import { greetingFor } from "../replies";
import { AssistantPanel } from "./AssistantPanel";
import { NottaLauncher } from "./NottaLauncher";
import { NottaPeek } from "./NottaPeek";

interface AssistantDockProps {
  role: Role;
  studentType?: StudentProfile["studentType"];
  firstName: string;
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
  const boxRef = React.useRef<HTMLDivElement>(null);
  const mascotRef = React.useRef<KhanaInstance | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const launcherRef = React.useRef<HTMLButtonElement>(null);
  const faceRef = React.useRef<SVGSVGElement>(null);
  const mascotBoxRef = React.useRef<HTMLDivElement>(null);
  const shouldFocusLauncher = React.useRef(false);
  const { token, user } = useAuth();
  const { pathname } = useLocation();
  const sessionId = React.useMemo(
    () => getOrCreateAssistantSessionId(user?.id),
    [user?.id],
  );
  const hasInteractedRef = React.useRef(false);
  const captureMorph = useMorph(boxRef, isOpen);
  useHeroFlight(faceRef, mascotBoxRef, isOpen);
  const { entries, isThinking, revealed, say, ask, hydrate } = useAssistantChat(
    {
      mascotRef,
    },
  );
  const { hasNews, markSeen } = useHasNews({
    isOpen,
    hasOpened,
    entryCount: entries.length,
  });
  const pages = assistantPages(role, studentType);

  React.useEffect(() => {
    if (!isOpen) {
      // Only once the button is no longer inert can it take the focus back.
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

  // Hum on every later opening (the first one: see NottaMascot), unless he is
  // busy thinking about an answer.
  React.useEffect(() => {
    const mascot = mascotRef.current;
    if (isOpen && mascot && mascot.mode !== "think") mascot.hum();
  }, [isOpen]);

  function handleOpen() {
    captureMorph();
    setIsOpen(true);
    if (!hasOpened) {
      setHasOpened(true);
      const openedAt = Date.now();
      void fetchAssistantSession(sessionId, token)
        .then(({ entries: storedEntries }) => {
          if (hasInteractedRef.current) return;
          if (storedEntries.length > 0) {
            hydrate(storedEntries);
            return;
          }
          const remainingHum = Math.max(
            0,
            KHANA_HUM_MS - (Date.now() - openedAt),
          );
          say(null, greetingFor(firstName), remainingHum);
        })
        .catch(() => {
          if (hasInteractedRef.current) return;
          const remainingHum = Math.max(
            0,
            KHANA_HUM_MS - (Date.now() - openedAt),
          );
          say(null, greetingFor(firstName), remainingHum);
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
    void ask(text, () =>
      sendAssistantMessage(sessionId, text, token, {
        pathname,
        role,
        ...(studentType ? { studentType } : {}),
      }),
    );
  }

  return (
    <aside
      aria-label="Assistant"
      className="pointer-events-none fixed end-4 bottom-4 z-40 max-sm:end-2 max-sm:bottom-2 print:hidden"
    >
      <NottaPeek isVisible={hasNews} />
      <div
        ref={boxRef}
        className={cn(
          "pointer-events-auto relative flex flex-col items-end justify-end overflow-hidden border bg-(--notta-stage) shadow-xl",
          isOpen
            ? "rounded-2xl border-border"
            : "rounded-[1.625rem] border-transparent transition-transform duration-(--motion-fast) hover:-translate-y-0.5 motion-reduce:transition-none",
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
            onAsk={handleAsk}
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
              : "relative opacity-100 delay-300 duration-150",
          )}
        />
      </div>
    </aside>
  );
}
