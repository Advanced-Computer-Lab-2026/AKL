import { CalendarDays, Clock3 } from "lucide-react";

import { DateField } from "@/components/DateField";
import { SectionCard } from "@/components/SectionCard";

import type { TermFormField } from "../types";

interface DateFieldConfig {
  name: TermFormField;
  label: string;
}

interface DateGroup {
  legend: string;
  description: string;
  fields: readonly DateFieldConfig[];
}

const DATE_GROUPS: readonly DateGroup[] = [
  {
    legend: "Term period",
    description: "The full academic term, including teaching and exams.",
    fields: [
      { name: "termStart", label: "Term start" },
      { name: "termEnd", label: "Term end" },
    ],
  },
  {
    legend: "Teaching period",
    description: "The first and last days of scheduled classes.",
    fields: [
      { name: "teachingStart", label: "Teaching start" },
      { name: "teachingEnd", label: "Teaching end" },
    ],
  },
];

interface TermDatesSectionProps {
  values: Record<TermFormField, string>;
  errorFor: (field: TermFormField) => string | undefined;
  onChange: (field: TermFormField, value: string) => void;
}

export function TermDatesSection({
  values,
  errorFor,
  onChange,
}: TermDatesSectionProps) {
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <SectionCard
        title="Academic calendar"
        aside={
          <CalendarDays
            aria-hidden="true"
            className="size-5 text-muted-foreground"
          />
        }
      >
        <div className="flex flex-col gap-6">
          {DATE_GROUPS.map(({ legend, description, fields }, index) => (
            <fieldset
              key={legend}
              className={index > 0 ? "border-t border-border pt-6" : undefined}
            >
              <legend className="sr-only">{legend}</legend>
              <p aria-hidden="true" className="font-semibold">
                {legend}
              </p>
              <p className="mt-1 mb-4 text-sm text-muted-foreground">
                {description}
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                {fields.map(({ name, label }) => (
                  <DateField
                    key={name}
                    id={`term-${name}`}
                    label={label}
                    value={values[name]}
                    error={errorFor(name)}
                    onChange={(value) => onChange(name, value)}
                  />
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </SectionCard>
      <SectionCard
        title="Student deadlines"
        aside={
          <Clock3 aria-hidden="true" className="size-5 text-muted-foreground" />
        }
      >
        <p className="mb-5 text-sm text-muted-foreground">
          Set the final day for each student request. Both deadlines must fall
          within the term period.
        </p>
        <div className="flex flex-col gap-5">
          <div>
            <DateField
              id="term-advisingDeadline"
              label="Advising deadline"
              value={values.advisingDeadline}
              error={errorFor("advisingDeadline")}
              onChange={(value) => onChange("advisingDeadline", value)}
            />
            <p className="mt-2 text-sm text-muted-foreground">
              Last day for advising students to request a slot change.
            </p>
          </div>
          <div className="border-t border-border pt-5">
            <DateField
              id="term-swapDeadline"
              label="Schedule swap deadline"
              value={values.swapDeadline}
              error={errorFor("swapDeadline")}
              onChange={(value) => onChange("swapDeadline", value)}
            />
            <p className="mt-2 text-sm text-muted-foreground">
              Last day for normal students to submit or complete a
              whole-schedule swap.
            </p>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
