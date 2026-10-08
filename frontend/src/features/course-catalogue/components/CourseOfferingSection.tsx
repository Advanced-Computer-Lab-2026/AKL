import { CheckboxGroupField } from "@/components/CheckboxGroupField";
import { SectionCard } from "@/components/SectionCard";
import { SelectField } from "@/components/SelectField";
import {
  MAJOR_LABEL,
  MAJORS,
  SEASON_LABEL,
  SEASONS,
} from "@/lib/academic-enums";

import { SEMESTERS } from "../labels";
import type { CourseSectionProps } from "./sectionProps";

const MAJOR_OPTIONS = MAJORS.map((value) => ({
  value,
  label: MAJOR_LABEL[value],
}));
const SEASON_OPTIONS = SEASONS.map((value) => ({
  value,
  label: SEASON_LABEL[value],
}));

export function CourseOfferingSection({
  values,
  errorFor,
  onChange,
}: CourseSectionProps) {
  return (
    <SectionCard title="Who takes it and when">
      <div className="flex flex-col gap-5">
        <CheckboxGroupField
          id="course-majors"
          legend="Majors"
          options={MAJOR_OPTIONS}
          selected={values.majors}
          error={errorFor("majors")}
          onChange={(majors) => onChange("majors", majors)}
        />
        <div className="max-w-xs">
          <SelectField
            id="course-semester"
            label="Recommended semester"
            value={values.recommendedSemester}
            onChange={(event) =>
              onChange("recommendedSemester", event.target.value)
            }
          >
            {SEMESTERS.map((semester) => (
              <option key={semester} value={semester}>
                Semester {semester}
              </option>
            ))}
          </SelectField>
        </div>
        <CheckboxGroupField
          id="course-seasons"
          legend="Offered in"
          options={SEASON_OPTIONS}
          selected={values.offeringSeasons}
          error={errorFor("offeringSeasons")}
          onChange={(seasons) => onChange("offeringSeasons", seasons)}
        />
      </div>
    </SectionCard>
  );
}
