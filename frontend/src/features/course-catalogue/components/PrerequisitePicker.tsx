import { X } from "lucide-react";

import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";

import type { PrerequisiteRef } from "../types";
import { PrerequisiteSuggestions } from "./PrerequisiteSuggestions";
import type { CourseSectionProps } from "./sectionProps";

interface PrerequisitePickerProps extends CourseSectionProps {
  /** The course being edited, if any. */
  courseId?: string;
}

/** Chosen prerequisites as removable chips, plus a search to add more. */
export function PrerequisitePicker({
  courseId,
  values,
  errorFor,
  onChange,
}: PrerequisitePickerProps) {
  const chosen = values.prerequisites;
  const error = errorFor("prerequisites");

  const add = (prerequisite: PrerequisiteRef) =>
    onChange("prerequisites", [...chosen, prerequisite]);
  const remove = (id: string) =>
    onChange(
      "prerequisites",
      chosen.filter((prerequisite) => prerequisite.id !== id),
    );

  return (
    <SectionCard title="Prerequisites">
      <div className="flex flex-col gap-4">
        {chosen.length > 0 ? (
          <ul
            className="flex flex-wrap gap-2"
            aria-label="Chosen prerequisites"
          >
            {chosen.map((prerequisite) => (
              <li
                key={prerequisite.id}
                className="flex items-center gap-1 rounded-full bg-pill py-1 pr-1 pl-3 text-sm font-semibold text-pill-foreground"
              >
                {prerequisite.code}
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Remove ${prerequisite.code}`}
                  onClick={() => remove(prerequisite.id)}
                >
                  <X aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            No prerequisites. Students can take this course without finishing
            another one first.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <PrerequisiteSuggestions
          courseId={courseId}
          majors={values.majors}
          semester={Number(values.recommendedSemester)}
          chosen={chosen}
          onAdd={add}
        />
      </div>
    </SectionCard>
  );
}
