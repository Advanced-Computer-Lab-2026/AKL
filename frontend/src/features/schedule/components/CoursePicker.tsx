import * as React from "react";
import { Search, X } from "lucide-react";

import { Alert } from "@/components/Alert";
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
  /** Lists only these courses (plus the selected ones) until "View all courses" is pressed. */
  isRecommended?: (option: OfferingOption) => boolean;
  /** Courses that must stay ticked (mandatory). */
  isLocked?: (option: OfferingOption) => boolean;
  /** Keeps chosen (and overlapping) lectures in every dropdown; for advising drafts. */
  showTakenSlots?: boolean;
}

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
  showTakenSlots = false,
}: CoursePickerProps) {
  const [search, setSearch] = React.useState("");
  const [isSearching, setIsSearching] = React.useState(false);
  const [showAll, setShowAll] = React.useState(false);
  const isFiltered = isRecommended !== undefined && !showAll;
  const visibleOptions = searchOfferings(options, search, semester).filter(
    (option) =>
      !isFiltered ||
      isRecommended(option) ||
      lectures[option.offering] !== undefined,
  );

  // Every chosen lecture slot, with the dropdown it sits in.
  const chosen = options.flatMap((option) =>
    (lectures[option.offering] ?? []).flatMap((id, index) => {
      const slot = option.slots.find((s) => s.id === id);
      return slot ? [{ slot, offering: option.offering, index }] : [];
    }),
  );

  return (
    <SectionCard className="pt-3 sm:pt-3 xl:min-h-0">
      {options.length === 0 ? (
        <Alert variant="info">
          No course offerings exist for the current term yet.
        </Alert>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {Object.keys(lectures).length} selected
            </p>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={isSearching ? "Close search" : "Search courses"}
              onClick={() => {
                setIsSearching((open) => !open);
                setSearch("");
              }}
            >
              {isSearching ? <X /> : <Search />}
            </Button>
          </div>
          {isSearching && (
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
            <Alert variant="info">
              {isFiltered
                ? "No courses offered this term are recommended for this semester."
                : "No courses match your search."}
            </Alert>
          ) : (
            <div className="xl:relative xl:min-h-72 xl:flex-1">
              <ul className="flex min-h-0 flex-col gap-2 overflow-y-auto pr-1 xl:absolute xl:inset-0">
                {visibleOptions.map((option) => (
                  <LectureRow
                    key={option.offering}
                    option={option}
                    lectureSlots={lectures[option.offering]}
                    onToggle={(isIncluded) =>
                      onToggle(option.offering, isIncluded)
                    }
                    onPick={(index, slotId) =>
                      onPick(option.offering, index, slotId)
                    }
                    extra={getExtra?.(option.offering)}
                    isLocked={isLocked?.(option)}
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
          {isRecommended && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAll((all) => !all)}
            >
              {showAll ? "Show recommended only" : "View all courses"}
            </Button>
          )}
        </div>
      )}
    </SectionCard>
  );
}
