import { FlaskConical, Trash2 } from "lucide-react";
import * as React from "react";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ListEmptyState } from "@/components/ListEmptyState";
import { Button } from "@/components/ui/button";
import { cn, revealStackedPreview } from "@/lib/utils";

import { deleteAllDemoPlans, useDemoSchedules } from "../demoSchedules";
import type {
  Day,
  GeneratedPlan,
  GeneratedSession,
  OfferingOption,
} from "../types";
import type { PreviewPart } from "../utils";
import { SchedulePreview } from "./SchedulePreview";

type Group = GeneratedPlan["groups"][number];

/** The generated classes as calendar parts: one made-up offering per course, with its picked slots. */
function demoParts(sessions: GeneratedSession[]): PreviewPart[] {
  const byCourse = new Map<string, OfferingOption>();
  const slotIds = new Map<string, string[]>();
  for (const { courseCode, type, slots } of sessions) {
    const option =
      byCourse.get(courseCode) ??
      ({
        offering: courseCode,
        courseCode,
        courseName: courseCode,
        majors: [],
        recommendedSemester: 0,
        isInSeason: true,
        lectureHours: 0,
        tutorialHours: 0,
        labHours: 0,
        isHumanities: false,
        slots: [],
      } satisfies OfferingOption);
    byCourse.set(courseCode, option);
    const ids = slotIds.get(courseCode) ?? [];
    slots.forEach((slot, i) => {
      const id = `${courseCode}|${type}|${i}|${slot.day}|${slot.startTime}`;
      option.slots.push({
        id,
        type,
        groupNumber: slot.groupNumber,
        day: slot.day as Day,
        startTime: slot.startTime,
        endTime: slot.endTime,
        room: slot.room,
        maxCapacity: 0,
        remaining: 0,
      });
      ids.push(id);
    });
    slotIds.set(courseCode, ids);
  }
  return [...byCourse].map(([code, option]) => ({
    option,
    slotIds: slotIds.get(code) ?? [],
  }));
}

interface Row {
  key: string;
  title: string;
  detail: string;
  sessions: GeneratedSession[];
}

function rowsOf(plans: GeneratedPlan[], mode: "groups" | "templates"): Row[] {
  return plans.flatMap((plan, run) =>
    plan.groups.flatMap((group: Group) => {
      const label = `${plan.major} · semester ${plan.semester} · group ${group.groupNumber}`;
      if (mode === "groups") {
        return [
          {
            key: `${run}-${group.groupNumber}`,
            title: label,
            detail: `${group.students} students · demo ${run + 1}`,
            sessions: group.lectures,
          },
        ];
      }
      return group.templates.map((template) => ({
        key: `${run}-${group.groupNumber}-${template.templateIdentifier}`,
        title: `${label} · tutorial ${template.templateIdentifier}`,
        detail: `${template.students} students · ${template.gaps} gaps · ${template.days} days · demo ${run + 1}`,
        sessions: [...group.lectures, ...template.sessions],
      }));
    }),
  );
}

/** The demo schedules of this browser, in place of the real list while demo mode is on. */
export function DemoSchedulesView({ mode }: { mode: "groups" | "templates" }) {
  const { plans } = useDemoSchedules();
  const [selectedKey, setSelectedKey] = React.useState<string | null>(null);
  const [isConfirming, setIsConfirming] = React.useState(false);
  const rows = rowsOf(plans, mode);
  const selected = rows.find((row) => row.key === selectedKey);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-border bg-card px-4 py-3">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <FlaskConical aria-hidden className="size-4 shrink-0" />
          Demo mode: these schedules live only in this browser. They can't be
          assigned to students or published, and the real schedules are hidden.
        </p>
        <Button
          variant="destructive"
          disabled={plans.length === 0}
          onClick={() => setIsConfirming(true)}
        >
          <Trash2 aria-hidden />
          Delete all
        </Button>
      </div>

      {rows.length === 0 ? (
        <ListEmptyState
          size="page"
          icon={FlaskConical}
          message="No demo schedules yet. Use “Generate demo schedules” to make some."
          className="m-0 rounded-2xl border border-border bg-card"
        />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]">
          <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-card max-xl:max-h-[28rem]">
            <ul className="flex min-h-0 flex-1 flex-col divide-y divide-border overflow-y-auto">
              {rows.map((row) => (
                <li key={row.key}>
                  <button
                    type="button"
                    aria-pressed={row.key === selectedKey}
                    onClick={() => {
                      setSelectedKey(row.key);
                      revealStackedPreview("demo-schedule-preview");
                    }}
                    className={cn(
                      "w-full cursor-pointer border-l-4 border-transparent px-4 py-3 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted",
                      row.key === selectedKey && "border-primary bg-muted",
                    )}
                  >
                    <span className="block font-medium">{row.title}</span>
                    <span className="block text-muted-foreground">
                      {row.detail}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <SchedulePreview
            id="demo-schedule-preview"
            untitled
            parts={selected ? demoParts(selected.sessions) : []}
            emptyText="Select a demo schedule to see its week."
          />
        </div>
      )}

      <ConfirmDialog
        open={isConfirming}
        onOpenChange={setIsConfirming}
        title="Delete all demo schedules?"
        description="Every demo schedule in this browser will be removed. Real schedules are not affected."
        confirmLabel="Delete all"
        onConfirm={() => {
          deleteAllDemoPlans();
          setSelectedKey(null);
          setIsConfirming(false);
        }}
      />
    </div>
  );
}
