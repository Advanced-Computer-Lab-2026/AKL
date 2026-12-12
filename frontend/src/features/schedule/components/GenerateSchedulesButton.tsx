import { Sparkles } from "lucide-react";
import * as React from "react";

import { Dialog } from "@/components/Dialog";
import { Button } from "@/components/ui/button";

import { useDemoSchedules } from "../demoSchedules";
import { DemoGeneratorPanel } from "./DemoGeneratorPanel";
import { ScheduleGeneratorPanel } from "./ScheduleGeneratorPanel";

/** Opens the schedule generator in a dialog, for the group and template schedule pages. */
export function GenerateSchedulesButton({
  mode,
  onGenerated,
}: {
  /** Which kind this list generates: group schedules or tutorial templates. */
  mode: "groups" | "templates";
  /** Called after the generated schedules were saved, to reload the list. */
  onGenerated: () => void;
}) {
  const [isOpen, setIsOpen] = React.useState(false);
  const { isOn: isDemo } = useDemoSchedules();
  return (
    <>
      <Button variant="outline" onClick={() => setIsOpen(true)}>
        <Sparkles aria-hidden />
        {isDemo
          ? "Generate demo schedules"
          : mode === "groups"
            ? "Generate groups"
            : "Generate templates"}
      </Button>
      <Dialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title={
          isDemo
            ? "Generate demo schedules"
            : mode === "groups"
              ? "Generate group schedules"
              : "Generate templates"
        }
        subtitle={
          isDemo
            ? "Plans groups and their templates from the real slots, but keeps them in this browser only. They can't be assigned to anyone."
            : mode === "groups"
              ? "Creates the lecture groups of a major and semester, fitted to the lecture halls with as few gaps as possible. Generate the templates afterwards."
              : "Creates unpublished tutorial and lab templates for the saved groups of a major and semester, with as few gaps as possible, within slot capacity."
        }
      >
        {isDemo ? (
          <DemoGeneratorPanel onGenerated={() => setIsOpen(false)} />
        ) : (
          <ScheduleGeneratorPanel
            mode={mode}
            onGenerated={() => {
              setIsOpen(false);
              onGenerated();
            }}
          />
        )}
      </Dialog>
    </>
  );
}
