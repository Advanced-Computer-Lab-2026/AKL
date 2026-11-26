import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";

import { Alert } from "@/components/Alert";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import {
  EARLIEST_TIME,
  LATEST_TIME,
  isDayKind,
  isTimeKind,
  type DraftItem,
} from "../draft";
import { DAY_LABEL, KIND_LABEL, SLOT_TYPE_LABEL } from "../labels";
import type { CourseRef, Day, PreferenceKind, SlotType } from "../types";
import { TimeField } from "./TimeField";

const DAYS = Object.keys(DAY_LABEL) as Day[];
const KINDS = Object.keys(KIND_LABEL) as PreferenceKind[];
const SLOT_TYPES = Object.keys(SLOT_TYPE_LABEL) as SlotType[];

interface PreferenceItemEditorProps {
  draft: DraftItem;
  /** 0-based position; shown as priority (position + 1) */
  index: number;
  isLast: boolean;
  courses: readonly CourseRef[];
  error: string | null | undefined;
  onChange: (patch: Partial<DraftItem>) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}

/** One ranked preference: its kind, the fields that kind needs, and controls. */
export function PreferenceItemEditor({
  draft,
  index,
  isLast,
  courses,
  error,
  onChange,
  onMove,
  onRemove,
}: PreferenceItemEditorProps) {
  const id = (field: string) => `pref-${draft.key}-${field}`;
  const priority = index + 1;

  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-card p-4",
        error ? "border-destructive/50" : "border-border",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span
          aria-label={`Priority ${priority}`}
          className="grid size-7 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
        >
          {priority}
        </span>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Move priority ${priority} up`}
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            <ArrowUp />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Move priority ${priority} down`}
            disabled={isLast}
            onClick={() => onMove(1)}
          >
            <ArrowDown />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove priority ${priority}`}
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
        </div>
      </div>

      {/* The fields share the whole row, however many this kind has. */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:*:min-w-64 sm:*:flex-1">
        <SelectField
          id={id("kind")}
          label="Preference"
          value={draft.kind}
          onChange={(event) =>
            onChange({ kind: event.target.value as PreferenceKind })
          }
        >
          {KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {KIND_LABEL[kind]}
            </option>
          ))}
        </SelectField>

        {(isDayKind(draft.kind) || isTimeKind(draft.kind)) && (
          <SelectField
            id={id("day")}
            label="Day"
            value={draft.day}
            onChange={(event) => onChange({ day: event.target.value as Day })}
          >
            <option value="">
              {isTimeKind(draft.kind) ? "Any day" : "Choose a day"}
            </option>
            {DAYS.map((day) => (
              <option key={day} value={day}>
                {DAY_LABEL[day]}
              </option>
            ))}
          </SelectField>
        )}

        {isTimeKind(draft.kind) && (
          <>
            <TimeField
              id={id("start")}
              label="From"
              value={draft.startTime}
              min={EARLIEST_TIME}
              max={LATEST_TIME}
              onChange={(startTime) => onChange({ startTime })}
            />
            <TimeField
              id={id("end")}
              label="To"
              value={draft.endTime}
              min={EARLIEST_TIME}
              max={LATEST_TIME}
              onChange={(endTime) => onChange({ endTime })}
            />
          </>
        )}

        {draft.kind === "PREFERRED_GROUP" && (
          <>
            <SelectField
              id={id("course")}
              label="Course"
              value={draft.courseId}
              disabled={courses.length === 0}
              onChange={(event) => onChange({ courseId: event.target.value })}
            >
              <option value="">
                {courses.length === 0
                  ? "No courses available"
                  : "Choose a course"}
              </option>
              {courses.map((course) => (
                <option key={course.courseId} value={course.courseId}>
                  {course.courseCode} · {course.name}
                </option>
              ))}
            </SelectField>
            <SelectField
              id={id("slot")}
              label="Slot type"
              value={draft.slotType}
              onChange={(event) =>
                onChange({ slotType: event.target.value as SlotType })
              }
            >
              <option value="">Choose one</option>
              {SLOT_TYPES.map((slotType) => (
                <option key={slotType} value={slotType}>
                  {SLOT_TYPE_LABEL[slotType]}
                </option>
              ))}
            </SelectField>
            <TextField
              id={id("group")}
              label="Group number"
              type="number"
              inputMode="numeric"
              min={1}
              value={draft.groupNumber}
              onChange={(event) =>
                onChange({ groupNumber: event.target.value })
              }
            />
          </>
        )}
      </div>

      {error && <Alert>{error}</Alert>}
    </li>
  );
}
