import "@fontsource-variable/noto-naskh-arabic";

import * as React from "react";

import { Logo } from "@/components/Logo";
import { cn } from "@/lib/utils";

type Hue = "sage" | "lake" | "apricot" | "iris" | "plum" | "honey";
type Slot = readonly [column: number, row: number];

interface Block {
  id: string;
  course: string;
  kind: string;
  hue: Hue;
  slot: Slot;
  /** A free slot this session moves to and back from once the week is full. */
  alternate?: Slot;
}

const DAY_LABELS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu"] as const;
const SLOT_TIMES = ["8:15", "10:00", "11:45", "1:45", "3:45"] as const;

/** One colour per course, in the order the sessions arrive. */
const BLOCKS: readonly Block[] = [
  { id: "a", course: "CSEN 601", kind: "Lecture", hue: "sage", slot: [0, 0] },
  { id: "b", course: "CSEN 604", kind: "Lecture", hue: "iris", slot: [3, 2] },
  { id: "c", course: "CSEN 602", kind: "Lecture", hue: "lake", slot: [1, 1] },
  { id: "d", course: "MATH 501", kind: "Lecture", hue: "honey", slot: [5, 0] },
  {
    id: "e",
    course: "CSEN 603",
    kind: "Lecture",
    hue: "apricot",
    slot: [2, 0],
  },
  { id: "f", course: "DMET 601", kind: "Lecture", hue: "plum", slot: [1, 3] },
  { id: "g", course: "CSEN 601", kind: "Lab", hue: "sage", slot: [4, 2] },
  {
    id: "h",
    course: "CSEN 603",
    kind: "Tutorial",
    hue: "apricot",
    slot: [4, 1],
  },
  {
    id: "i",
    course: "CSEN 602",
    kind: "Tutorial",
    hue: "lake",
    slot: [3, 0],
    alternate: [4, 0],
  },
  { id: "j", course: "CSEN 601", kind: "Tutorial", hue: "sage", slot: [2, 1] },
  {
    id: "k",
    course: "MATH 501",
    kind: "Tutorial",
    hue: "honey",
    slot: [2, 3],
    alternate: [0, 4],
  },
  { id: "l", course: "CSEN 603", kind: "Lab", hue: "apricot", slot: [0, 2] },
  {
    id: "m",
    course: "CSEN 604",
    kind: "Tutorial",
    hue: "iris",
    slot: [5, 1],
    alternate: [5, 3],
  },
  {
    id: "n",
    course: "DMET 601",
    kind: "Tutorial",
    hue: "plum",
    slot: [3, 4],
    alternate: [4, 3],
  },
];
const MOVERS = BLOCKS.filter((block) => block.alternate);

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

const TICK_MS = 650;
/** Ticks the full week rests before sessions start moving, and between moves. */
const REST_TICKS = 7;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const subscribeToMotion = (onChange: () => void) => {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const prefersReducedMotion = () => window.matchMedia(REDUCED_MOTION).matches;

/** Counts up while motion is allowed; stays on the finished week when it isn't. */
function useWeekTick() {
  const isStill = React.useSyncExternalStore(
    subscribeToMotion,
    prefersReducedMotion,
  );
  const [tick, setTick] = React.useState(0);

  React.useEffect(() => {
    if (isStill) return undefined;
    const timer = window.setInterval(
      () => setTick((current) => current + 1),
      TICK_MS,
    );
    return () => window.clearInterval(timer);
  }, [isStill]);

  return isStill ? BLOCKS.length : tick;
}

/** Where every session sits at this tick, plus the slot one has just left. */
function weekAt(tick: number) {
  const move = Math.floor((tick - BLOCKS.length) / REST_TICKS) - 1;
  const hasJustMoved = move >= 0 && (tick - BLOCKS.length) % REST_TICKS === 0;
  const placed = BLOCKS.slice(0, tick).map((block) => {
    const turn = MOVERS.indexOf(block);
    const moves =
      turn < 0 || move < turn
        ? 0
        : Math.floor((move - turn) / MOVERS.length) + 1;
    const isMoved = moves % 2 === 1;
    return {
      block,
      slot: isMoved && block.alternate ? block.alternate : block.slot,
      left:
        hasJustMoved && move % MOVERS.length === turn
          ? isMoved
            ? block.slot
            : block.alternate
          : undefined,
    };
  });
  return placed;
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
  const week = weekAt(useWeekTick());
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
          {week.map(({ block, slot, left }) => (
            <React.Fragment key={block.id}>
              {left && (
                <span
                  key={`left-${left.join("-")}`}
                  style={place(left)}
                  className={cn(
                    BLOCK_CLASSES,
                    HUE_CLASSES[block.hue],
                    "animate-out fill-mode-forwards fade-out-0 zoom-out-90 duration-500",
                  )}
                />
              )}
              <span
                key={slot.join("-")}
                style={place(slot)}
                className={cn(
                  BLOCK_CLASSES,
                  HUE_CLASSES[block.hue],
                  "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-8 motion-safe:duration-700 motion-safe:ease-[cubic-bezier(0.16,1,0.3,1)]",
                )}
              >
                <span className="hidden truncate text-sm leading-tight font-semibold lg:block">
                  {block.course}
                </span>
                <span className="hidden truncate text-xs leading-tight opacity-80 xl:block">
                  {block.kind}
                </span>
              </span>
            </React.Fragment>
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
 * wordmark, جدول ("schedule"), and a week of sessions that schedules itself.
 * A short band on phones. The timetable is decorative and hidden from
 * assistive technology; it rests on the finished week under reduced motion.
 */
export function AuthBrandPanel() {
  return (
    <div className="flex flex-col gap-4 border-b border-sidebar-border bg-sidebar px-5 py-5 text-sidebar-foreground sm:px-8 lg:gap-10 lg:border-r lg:border-b-0 lg:p-10 xl:p-14">
      <div className="flex items-center justify-between gap-6">
        <Logo surface="sidebar" className="h-9 lg:h-16 xl:h-20" />
        <span
          lang="ar"
          dir="rtl"
          className="font-['Noto_Naskh_Arabic_Variable',serif] text-3xl leading-none font-semibold lg:text-6xl xl:text-7xl"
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
