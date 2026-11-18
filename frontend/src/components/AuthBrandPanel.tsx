import * as React from "react";

import { Logo } from "@/components/Logo";
import { cn } from "@/lib/utils";

type Hue = "sage" | "lake" | "apricot" | "iris" | "plum" | "honey";
type Slot = readonly [column: number, row: number];

interface Block {
  id: string;
  course: string;
  kind: "Lecture" | "Tutorial" | "Lab";
  hue: Hue;
  slot: Slot;
}

const DAY_LABELS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu"] as const;
const SLOT_TIMES = ["8:15", "10:00", "11:45", "1:45", "3:45"] as const;
const HUES: readonly Hue[] = ["sage", "lake", "apricot", "iris", "plum", "honey"];

const TOTAL_COLUMNS = DAY_LABELS.length; // 6
const TOTAL_ROWS = SLOT_TIMES.length; // 5
const HALF_FULL_COUNT = (TOTAL_COLUMNS * TOTAL_ROWS) / 2; // 15 slots out of 30

/**
 * Course pools grouped strictly by semester so every generated schedule
 * contains courses from the exact same semester.
 */
const SEMESTER_COURSE_POOLS: readonly (readonly string[])[] = [
  ["CSEN 301", "CSEN 302", "MATH 301", "ELCT 301", "PHYS 301", "DMET 301"],
  ["CSEN 401", "CSEN 402", "CSEN 403", "CSEN 404", "MATH 401", "ELCT 401"],
  ["CSEN 501", "CSEN 502", "CSEN 503", "DMET 501", "DMET 502", "MATH 501"],
  ["CSEN 601", "CSEN 602", "CSEN 603", "CSEN 604", "CSEN 605", "DMET 601"],
  ["CSEN 701", "CSEN 702", "CSEN 703", "CSEN 704", "DMET 701", "DMET 702"],
  ["CSEN 801", "CSEN 802", "CSEN 803", "CSEN 804", "DMET 801", "DMET 802"],
];

const ALL_SLOTS: readonly Slot[] = DAY_LABELS.flatMap((_, col) =>
  SLOT_TIMES.map((__, row) => [col, row] as const),
);

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = temp;
  }
  return copy;
}

/**
 * Generates a random schedule with 15 sessions (half of the 30-slot grid)
 * where all courses belong to the same semester.
 */
function generateRandomSchedule(excludePoolIndex?: number): {
  poolIndex: number;
  blocks: Block[];
} {
  const candidateIndices = SEMESTER_COURSE_POOLS.map((_, idx) => idx).filter(
    (idx) => idx !== excludePoolIndex,
  );
  const poolIndex =
    candidateIndices[Math.floor(Math.random() * candidateIndices.length)] ?? 0;
  const courses = shuffle(SEMESTER_COURSE_POOLS[poolIndex]!);
  const hues = shuffle(HUES);
  const chosenSlots = shuffle(ALL_SLOTS).slice(0, HALF_FULL_COUNT);

  const sessions: Omit<Block, "id" | "slot">[] = [];

  // 6 Lectures + 6 Tutorials (12 sessions) + 3 Labs (3 sessions) = 15 sessions
  courses.forEach((course, idx) => {
    const hue = hues[idx % hues.length]!;
    sessions.push({ course, kind: "Lecture", hue });
    sessions.push({ course, kind: "Tutorial", hue });
    if (idx < 3) {
      sessions.push({ course, kind: "Lab", hue });
    }
  });

  const shuffledSessions = shuffle(sessions).slice(0, HALF_FULL_COUNT);

  const blocks: Block[] = shuffledSessions.map((session, idx) => ({
    ...session,
    id: `${session.course}-${session.kind}-${idx}`,
    slot: chosenSlots[idx]!,
  }));

  return { poolIndex, blocks };
}

/** Block colours from the extended palette; the sage sidebar swaps the two hues that would vanish on it. */
const HUE_CLASSES: Record<Hue, string> = {
  sage: "bg-[var(--jd-sage-300)] text-[var(--jd-sage-900)] [[data-palette=sage]_&]:bg-[var(--jd-sage-700)] [[data-palette=sage]_&]:text-[var(--jd-sage-50)]",
  lake: "bg-[var(--jd-lake-300)] text-[var(--jd-lake-900)]",
  apricot: "bg-[var(--jd-apricot-300)] text-[var(--jd-apricot-900)]",
  iris: "bg-[var(--jd-iris-300)] text-[var(--jd-iris-900)]",
  plum: "bg-[var(--jd-plum-300)] text-[var(--jd-plum-900)]",
  honey:
    "bg-[var(--jd-honey-300)] text-[var(--jd-honey-900)] [[data-palette=sage]_&]:bg-[var(--jd-honey-100)]",
};

const SCHEDULE_CYCLE_MS = 5000;

function useRandomScheduleCycle() {
  const [state, setState] = React.useState(() => {
    const initial = generateRandomSchedule();
    return {
      generation: 0,
      poolIndex: initial.poolIndex,
      currentBlocks: initial.blocks,
      previousBlocks: [] as Block[],
    };
  });

  React.useEffect(() => {
    const timer = window.setInterval(() => {
      setState((prev) => {
        const next = generateRandomSchedule(prev.poolIndex);
        return {
          generation: prev.generation + 1,
          poolIndex: next.poolIndex,
          currentBlocks: next.blocks,
          previousBlocks: prev.currentBlocks,
        };
      });
    }, SCHEDULE_CYCLE_MS);

    return () => window.clearInterval(timer);
  }, []);

  return state;
}

/** Days run down the side and times across the top, so a slot's day is its row. */
const place = ([day, time]: Slot): React.CSSProperties => ({
  gridColumn: time + 1,
  gridRow: day + 1,
});

const BLOCK_CLASSES =
  "m-0.5 flex min-w-0 flex-col justify-center rounded-sm lg:m-1 lg:rounded-control lg:px-2.5";

/** Sunday-first getDay() to a Sat-first column; Friday has no column. */
const todayColumn = () => [1, 2, 3, 4, 5, -1, 0][new Date().getDay()];

function WeekBlocks() {
  const { generation, currentBlocks, previousBlocks } = useRandomScheduleCycle();
  const [today] = React.useState(todayColumn);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 lg:max-h-[30rem]">
      <div className="hidden pl-14 text-xs tabular-nums opacity-80 lg:grid lg:grid-cols-5">
        {SLOT_TIMES.map((time) => (
          <span key={time} className="pl-1.5">
            {time}
          </span>
        ))}
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="hidden w-14 shrink-0 grid-rows-6 text-sm font-semibold lg:grid">
          {DAY_LABELS.map((day, row) => (
            <span key={day} className="flex items-center">
              <span
                className={cn(
                  "rounded-lg px-2.5 py-1",
                  row === today &&
                    "bg-sidebar-primary text-sidebar-primary-foreground",
                )}
              >
                {day}
              </span>
            </span>
          ))}
        </div>
        <div className="relative grid min-w-0 flex-1 grid-cols-5 grid-rows-6 overflow-hidden rounded-container border border-sidebar-foreground/15">
          {DAY_LABELS.flatMap((day, row) =>
            SLOT_TIMES.map((time, column) => (
              <span
                key={`${day}-${time}`}
                style={place([row, column])}
                className={cn(
                  "border-sidebar-foreground/10",
                  column > 0 && "border-l",
                  row > 0 && "border-t",
                )}
              />
            )),
          )}

          {/* Outgoing schedule blocks animating out */}
          {previousBlocks.map((block) => (
            <span
              key={`prev-${generation}-${block.id}-${block.slot.join("-")}`}
              style={place(block.slot)}
              className={cn(
                BLOCK_CLASSES,
                HUE_CLASSES[block.hue],
                "pointer-events-none animate-out fill-mode-forwards fade-out-0 zoom-out-90 duration-500",
              )}
            >
              <span className="hidden truncate text-sm leading-tight font-semibold lg:block">
                {block.course}
              </span>
              <span className="hidden truncate text-xs leading-tight opacity-80 xl:block">
                {block.kind}
              </span>
            </span>
          ))}

          {/* Current schedule blocks animating in */}
          {currentBlocks.map((block, index) => (
            <span
              key={`curr-${generation}-${block.id}-${block.slot.join("-")}`}
              style={{
                ...place(block.slot),
                animationDelay: `${index * 25}ms`,
              }}
              className={cn(
                BLOCK_CLASSES,
                HUE_CLASSES[block.hue],
                "animate-in fill-mode-both fade-in-0 slide-in-from-top-6 duration-600 ease-[cubic-bezier(0.16,1,0.3,1)]",
              )}
            >
              <span className="hidden truncate text-sm leading-tight font-semibold lg:block">
                {block.course}
              </span>
              <span className="hidden truncate text-xs leading-tight opacity-80 xl:block">
                {block.kind}
              </span>
            </span>
          ))}

          {today >= 0 && (
            <span
              style={{ gridRow: today + 1, gridColumn: "1 / -1" }}
              className="pointer-events-none relative"
            >
              <span className="absolute inset-y-0 left-[46%] w-0.5 bg-now" />
              <span className="absolute left-[46%] top-0 size-2 -translate-y-1/2 -translate-x-[3px] rotate-45 bg-now" />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * The brand side of the sign-in pages, in the palette's sidebar colours: the
 * wordmark, جدول ("schedule"), and a week of sessions that cycles through
 * random half-full same-semester schedules every 5 seconds.
 */
export function AuthBrandPanel() {
  return (
    <div className="flex flex-col gap-4 border-b border-sidebar-border bg-sidebar px-5 py-5 text-sidebar-foreground sm:px-8 lg:gap-10 lg:border-r lg:border-b-0 lg:p-10 xl:p-14">
      <div className="flex items-center justify-between gap-6">
        <Logo surface="sidebar" className="h-9 lg:h-16 xl:h-20" />
        <span
          lang="ar"
          dir="rtl"
          className="font-['Noto_Naskh_Arabic_Variable','Noto_Naskh_Arabic',serif] text-3xl leading-none font-semibold lg:text-6xl xl:text-7xl"
        >
          جدول
        </span>
      </div>
      <p className="hidden max-w-md font-heading text-3xl leading-tight font-semibold text-balance lg:block xl:text-4xl">
        Your whole semester, on one calm page.
      </p>
      <div
        aria-hidden="true"
        className="flex h-20 min-h-0 flex-col sm:h-24 lg:mt-auto lg:h-auto lg:flex-1 lg:justify-end"
      >
        <WeekBlocks />
      </div>
    </div>
  );
}
