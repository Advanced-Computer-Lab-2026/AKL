import * as React from "react";
import { Search, X, BookOpen, SearchX } from "lucide-react";

import { ListEmptyState } from "@/components/ListEmptyState";
import { SectionCard } from "@/components/SectionCard";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";

import type { OfferingOption } from "../types";
import { searchOfferings } from "../utils";
import { type ExtraSlots, LectureRow } from "./LectureRow";

interface CoursePickerProps {
  options: OfferingOption[];
  /** Offering id -> chosen lecture slot ids ("" for none), one per dropdown; courses not in the group are absent. */
  lectures: Record<string, string[]>;
  /** The group's semester, whose courses are listed first. */
  semester: number;
  onToggle: (offering: string, isIncluded: boolean) => void;
  onPick: (offering: string, index: number, slotId: string) => void;
  /** Tutorial and lab picks for a course, when the schedule chooses them too. */
  getExtra?: (offering: string) => ExtraSlots;
  /** Lists only these courses (plus the selected ones) until the show-all toggle is pressed. */
  isRecommended?: (option: OfferingOption) => boolean;
  /** Courses that must stay ticked (mandatory). */
  isLocked?: (option: OfferingOption) => boolean;
  /** Courses that can be neither ticked nor unticked; their slots can still change. */
  isFixed?: (option: OfferingOption) => boolean;
  /** Keeps chosen (and overlapping) lectures in every dropdown; for advising drafts. */
  showTakenSlots?: boolean;
  /** Keeps the search field open instead of behind a toggle button. */
  isSearchAlwaysVisible?: boolean;
  /** Below xl, shows about four courses and scrolls the rest, so content below stays on screen; from xl the list fills the container. */
  isCompact?: boolean;
  /** Shows each slot's remaining seats and a "View slots" panel per chosen course. */
  showCapacity?: boolean;
  /** Adds "All Courses" / "Selected Courses" tabs; the second lists just the ticked courses. */
  canFilterSelected?: boolean;
  /** Slots the schedule already holds a seat in: selectable even when full. */
  isHeld?: (slotId: string) => boolean;
  /** Why the student can't take a course; such courses are greyed out and listed last. */
  getIneligibleReasons?: (option: OfferingOption) => string[] | undefined;
  /** Text of the `isRecommended` show-all toggle and of its empty list. */
  filterLabels?: { showAll: string; showFiltered: string; empty: string };
  /** Outlines the container in red, e.g. while the picks can't be saved. */
  hasError?: boolean;
}

const DEFAULT_FILTER_LABELS = {
  showAll: "View all courses",
  showFiltered: "Show recommended only",
  empty: "No courses offered this term are recommended for this semester.",
};

/** Searchable list of the term's courses: tick the ones in the group and choose their lecture. */
export function CoursePicker({
  options,
  lectures,
  semester,
  onToggle,
  onPick,
  getExtra,
  isRecommended,
  isLocked,
  isFixed,
  showTakenSlots = false,
  isSearchAlwaysVisible = false,
  isCompact = false,
  showCapacity = false,
  canFilterSelected = false,
  isHeld,
  getIneligibleReasons,
  filterLabels = DEFAULT_FILTER_LABELS,
  hasError = false,
}: CoursePickerProps) {
  const [search, setSearch] = React.useState("");
  const [onlySelected, setOnlySelected] = React.useState(false);
  const isOnlySelected = canFilterSelected && onlySelected;
  const [isSearchOpen, setIsSearchOpen] = React.useState(false);
  const isSearching = isSearchAlwaysVisible || isSearchOpen;
  const [showAll, setShowAll] = React.useState(false);
  const isFiltered = isRecommended !== undefined && !showAll;
  const isSelected = (option: OfferingOption) =>
    lectures[option.offering] !== undefined;
  const isIneligible = (option: OfferingOption) =>
    Boolean(getIneligibleReasons?.(option)?.length);
  const visibleOptions = searchOfferings(options, search, semester)
    .filter(
      (option) =>
        (!isOnlySelected || isSelected(option)) &&
        (!isFiltered || isRecommended(option) || isSelected(option)),
    )
    // Stable: courses the student can take first, the greyed-out rest after.
    .sort((a, b) => Number(isIneligible(a)) - Number(isIneligible(b)));

  // Every chosen lecture slot, with the dropdown it sits in.
  const chosen = options.flatMap((option) =>
    (lectures[option.offering] ?? []).flatMap((id, index) => {
      const slot = option.slots.find((s) => s.id === id);
      return slot ? [{ slot, offering: option.offering, index }] : [];
    }),
  );

  return (
    <SectionCard
      className={`pt-3 sm:pt-3 xl:min-h-0 ${
        hasError ? "border-2 border-destructive ring-4 ring-destructive/15" : ""
      }`}
    >
      {options.length === 0 ? (
        <ListEmptyState
          icon={BookOpen}
          message="No course offerings exist for the current term yet."
          className="m-0"
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          {canFilterSelected && (
            <div
              role="tablist"
              aria-label="Courses"
              className="flex border-b border-border"
              onKeyDown={(event) => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
                  return;
                event.preventDefault();
                setOnlySelected((only) => !only);
                // Move focus with the selection, as tabs do.
                const tabs =
                  event.currentTarget.querySelectorAll<HTMLButtonElement>(
                    '[role="tab"]',
                  );
                tabs[isOnlySelected ? 0 : 1]?.focus();
              }}
            >
              {(
                [
                  [false, "All Courses"],
                  [true, "Selected Courses"],
                ] as const
              ).map(([value, label]) => {
                const isActive = isOnlySelected === value;
                return (
                  <button
                    key={label}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    tabIndex={isActive ? 0 : -1}
                    onClick={() => setOnlySelected(value)}
                    className={`-mb-px flex-1 border-b-2 px-3 py-2 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none ${
                      isActive
                        ? "border-primary text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            {isSearchAlwaysVisible && (
              <label htmlFor="course-search" className="text-sm font-semibold">
                Search courses
              </label>
            )}
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {Object.keys(lectures).length} selected
            </p>
            {!isSearchAlwaysVisible && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={isSearching ? "Close search" : "Search courses"}
                onClick={() => {
                  setIsSearchOpen((open) => !open);
                  setSearch("");
                }}
              >
                {isSearching ? <X /> : <Search />}
              </Button>
            )}
          </div>
          {isSearchAlwaysVisible && (
            <TextField
              id="course-search"
              label="Search courses"
              hideLabel
              type="search"
              placeholder="Code or name"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          )}
          {!isSearchAlwaysVisible && isSearching && (
            <TextField
              id="course-search"
              label="Search courses"
              type="search"
              autoFocus
              placeholder="Code or name"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          )}
          {visibleOptions.length === 0 ? (
            <ListEmptyState
              icon={SearchX}
              message={
                isOnlySelected
                  ? search.trim()
                    ? "No selected courses match your search."
                    : "No courses selected yet. Pick some from All Courses."
                  : isFiltered && !search.trim()
                    ? filterLabels.empty
                    : "No courses match your search."
              }
              className="m-0"
            />
          ) : (
            <div className="xl:relative xl:min-h-72 xl:flex-1">
              <ul
                className={`flex min-h-0 flex-col gap-2 overflow-y-auto pr-1 xl:absolute xl:inset-0 ${
                  // Below xl: 4 unticked rows (3.625rem each) + 3 gaps (0.5rem)
                  // = 16rem. From xl the list fills the rest of the container.
                  isCompact ? "max-h-64 overscroll-contain xl:max-h-none" : ""
                }`}
              >
                {visibleOptions.map((option) => (
                  <LectureRow
                    key={option.offering}
                    option={option}
                    search={search}
                    lectureSlots={lectures[option.offering]}
                    onToggle={(isIncluded) =>
                      onToggle(option.offering, isIncluded)
                    }
                    onPick={(index, slotId) =>
                      onPick(option.offering, index, slotId)
                    }
                    extra={getExtra?.(option.offering)}
                    isLocked={isLocked?.(option)}
                    isFixed={isFixed?.(option)}
                    showCapacity={showCapacity}
                    isHeld={isHeld}
                    ineligibleReasons={getIneligibleReasons?.(option)}
                    takenBy={
                      showTakenSlots
                        ? undefined
                        : (index) =>
                            chosen
                              .filter(
                                (c) =>
                                  c.offering !== option.offering ||
                                  c.index !== index,
                              )
                              .map((c) => c.slot)
                    }
                  />
                ))}
              </ul>
            </div>
          )}
          {/* The Selected Courses tab lists ticked courses whatever this filter says. */}
          {isRecommended && !isOnlySelected && (
            <Button
              type="button"
              variant="outline"
              aria-pressed={showAll}
              onClick={() => setShowAll((all) => !all)}
            >
              {showAll ? filterLabels.showFiltered : filterLabels.showAll}
            </Button>
          )}
        </div>
      )}
    </SectionCard>
  );
}
