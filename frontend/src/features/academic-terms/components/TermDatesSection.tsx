import { SectionCard } from "@/components/SectionCard";
import { TextField } from "@/components/TextField";

import type { TermFormField } from "../types";

interface DateFieldConfig {
  name: TermFormField;
  label: string;
}

interface DateGroup {
  legend: string;
  hint: string;
  fields: readonly DateFieldConfig[];
}

const DATE_GROUPS: readonly DateGroup[] = [
  {
    legend: "Term period",
    hint: "The first and last day of the term.",
    fields: [
      { name: "termStart", label: "Term start" },
      { name: "termEnd", label: "Term end" },
    ],
  },
  {
    legend: "Teaching period",
    hint: "Must sit inside the term period.",
    fields: [
      { name: "teachingStart", label: "Teaching start" },
      { name: "teachingEnd", label: "Teaching end" },
    ],
  },
  {
    legend: "Deadlines",
    hint: "Actions are blocked after these days. Both must fall inside the term.",
    fields: [
      { name: "advisingDeadline", label: "Advising deadline" },
      { name: "swapDeadline", label: "Normal-student schedule swap deadline" },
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
    <SectionCard title="Dates">
      <div className="flex flex-col gap-6">
        {DATE_GROUPS.map(({ legend, hint, fields }) => (
          <fieldset key={legend}>
            <legend className="text-sm font-semibold">{legend}</legend>
            <p className="mt-0.5 mb-3 text-sm text-muted-foreground">{hint}</p>
            <div className="grid gap-4 md:grid-cols-2">
              {fields.map(({ name, label }) => (
                <TextField
                  key={name}
                  id={`term-${name}`}
                  label={label}
                  type="date"
                  value={values[name]}
                  error={errorFor(name)}
                  onChange={(event) => onChange(name, event.target.value)}
                />
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </SectionCard>
  );
}
