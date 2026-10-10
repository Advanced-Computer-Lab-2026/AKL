import { DateField } from "@/components/DateField";
import { SectionCard } from "@/components/SectionCard";

import type { TermFormField } from "../types";

interface DateFieldConfig {
  name: TermFormField;
  label: string;
}

interface DateGroup {
  legend: string;
  fields: readonly DateFieldConfig[];
}

const DATE_GROUPS: readonly DateGroup[] = [
  {
    legend: "Term period",
    fields: [
      { name: "termStart", label: "Term start" },
      { name: "termEnd", label: "Term end" },
    ],
  },
  {
    legend: "Teaching period",
    fields: [
      { name: "teachingStart", label: "Teaching start" },
      { name: "teachingEnd", label: "Teaching end" },
    ],
  },
  {
    legend: "Deadlines",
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
        {DATE_GROUPS.map(({ legend, fields }) => (
          <fieldset key={legend}>
            <legend className="mb-3 text-sm font-semibold">{legend}</legend>
            <div className="grid gap-4 md:grid-cols-2">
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
  );
}
