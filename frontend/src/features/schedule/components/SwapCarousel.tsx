import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { SelectField } from "@/components/SelectField";
import { Button } from "@/components/ui/button";

import type { SwapOption } from "../types";
import { scheduleGroupLabel } from "../utils";
import { SwapOptionCard } from "./SwapOptionCard";

/** A horizontal finger movement of at least this many pixels moves one card. */
const SWIPE_PX = 50;

interface SwapCarouselProps {
  options: readonly SwapOption[];
  /** The card on show. */
  index: number;
  onIndexChange: (index: number) => void;
}

const labelOf = (option: SwapOption) =>
  scheduleGroupLabel(option) ?? `Group ${option.groupNumber}`;

/** True when the page is laid out right to left, so "next" sits on the left. */
const isRtl = (element: HTMLElement | null) =>
  element !== null && getComputedStyle(element).direction === "rtl";

/**
 * True when the touch started inside something that scrolls sideways (the
 * week grid on a phone), so that gesture scrolls it instead of changing card.
 */
function startsInSideScroller(target: EventTarget | null, root: HTMLElement) {
  for (
    let element = target instanceof HTMLElement ? target : null;
    element && element !== root;
    element = element.parentElement
  ) {
    if (element.scrollWidth > element.clientWidth + 1) {
      const { overflowX } = getComputedStyle(element);
      if (overflowX === "auto" || overflowX === "scroll") return true;
    }
  }
  return false;
}

/**
 * One swap option at a time. Move with the arrow buttons, a swipe, the
 * keyboard's left/right arrows (mirrored right to left) or the group list.
 */
export function SwapCarousel({
  options,
  index,
  onIndexChange,
}: SwapCarouselProps) {
  const regionRef = React.useRef<HTMLElement>(null);
  const touchStart = React.useRef<{ x: number; y: number } | null>(null);
  const count = options.length;
  const current = options[index];

  const go = (next: number) => {
    if (next >= 0 && next < count) onIndexChange(next);
  };
  /** One step in reading order: right to left pages read the other way. */
  const step = (towardsEnd: boolean) =>
    go(index + (towardsEnd !== isRtl(regionRef.current) ? 1 : -1));

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    // Arrow keys inside the group list belong to the list.
    if ((event.target as HTMLElement).closest("select, input, textarea"))
      return;
    event.preventDefault();
    step(event.key === "ArrowRight");
  };

  const handleTouchStart = (event: React.TouchEvent<HTMLElement>) => {
    const root = regionRef.current;
    if (
      !root ||
      event.touches.length !== 1 ||
      startsInSideScroller(event.target, root)
    ) {
      touchStart.current = null;
      return;
    }
    touchStart.current = {
      x: event.touches[0].clientX,
      y: event.touches[0].clientY,
    };
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLElement>) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;
    // Mostly sideways and long enough, so a page scroll never changes card.
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    // Swiping left brings in the card on the right.
    step(dx < 0);
  };

  return (
    <section
      ref={regionRef}
      aria-roledescription="carousel"
      aria-label="Groups you can switch to"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="flex min-h-0 flex-col gap-4 rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-full sm:w-72">
          <SelectField
            id="swap-option"
            label="Jump to a group"
            value={current.templateId}
            onChange={(event) =>
              go(
                options.findIndex(
                  (option) => option.templateId === event.target.value,
                ),
              )
            }
          >
            {options.map((option) => (
              <option key={option.templateId} value={option.templateId}>
                {labelOf(option)}
              </option>
            ))}
          </SelectField>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon-lg"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            aria-label="Previous group"
          >
            <ChevronLeft className="rtl:rotate-180" aria-hidden="true" />
          </Button>
          <p
            aria-live="polite"
            className="min-w-16 text-center text-sm font-semibold tabular-nums"
          >
            {index + 1} of {count}
          </p>
          <Button
            variant="outline"
            size="icon-lg"
            onClick={() => go(index + 1)}
            disabled={index === count - 1}
            aria-label="Next group"
          >
            <ChevronRight className="rtl:rotate-180" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div
        key={current.templateId}
        role="group"
        aria-roledescription="slide"
        aria-label={`${index + 1} of ${count}: ${labelOf(current)}`}
        className="flex min-h-0 flex-col motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
      >
        <SwapOptionCard option={current} />
      </div>
    </section>
  );
}
