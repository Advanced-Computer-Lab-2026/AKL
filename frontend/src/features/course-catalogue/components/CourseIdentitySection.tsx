import { CheckboxGroupField } from "@/components/CheckboxGroupField";
import { SectionCard } from "@/components/SectionCard";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import {
  MAJOR_LABEL,
  MAJORS,
  SEASON_LABEL,
  SEASONS,
} from "@/lib/academic-enums";

import {
  COURSE_TYPE_LABEL,
  COURSE_TYPES,
  FACULTIES,
  FACULTY_LABEL,
  SEMESTERS,
} from "../labels";
import type { CourseType, Faculty } from "../types";
import type { CourseSectionProps } from "./sectionProps";

const MAJOR_OPTIONS = MAJORS.map((value) => ({
  value,
  label: MAJOR_LABEL[value],
}));
const SEASON_OPTIONS = SEASONS.map((value) => ({
  value,
  label: SEASON_LABEL[value],
}));

export function CourseIdentitySection({
  values,
  errorFor,
  onChange,
}: CourseSectionProps) {
  return (
    <SectionCard title="Course">
      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          id="course-code"
          label="Code"
          required
          placeholder="CSEN 301"
          autoComplete="off"
          value={values.code}
          error={errorFor("code")}
          onChange={(event) => onChange("code", event.target.value)}
        />
        <TextField
          id="course-name"
          label="Name"
          required
          autoComplete="off"
          value={values.name}
          error={errorFor("name")}
          onChange={(event) => onChange("name", event.target.value)}
        />
        <TextField
          id="course-lecture-hours"
          label="Lecture hours"
          placeholder="2"
          value={values.lectureHours}
          error={errorFor("lectureHours")}
          onChange={(event) => onChange("lectureHours", event.target.value)}
        />
        <TextField
          id="course-tutorial-hours"
          label="Tutorial hours"
          placeholder="2"
          value={values.tutorialHours}
          error={errorFor("tutorialHours")}
          onChange={(event) => onChange("tutorialHours", event.target.value)}
        />
        <TextField
          id="course-lab-hours"
          label="Lab hours"
          placeholder="2"
          value={values.labHours}
          error={errorFor("labHours")}
          onChange={(event) => onChange("labHours", event.target.value)}
        />
        <SelectField
          id="course-type"
          label="Type"
          required
          value={values.courseType}
          onChange={(event) =>
            onChange("courseType", event.target.value as CourseType)
          }
        >
          {COURSE_TYPES.map((type) => (
            <option key={type} value={type}>
              {COURSE_TYPE_LABEL[type]}
            </option>
          ))}
        </SelectField>
        <SelectField
          id="course-faculty"
          label="Faculty"
          required
          value={values.faculty}
          onChange={(event) =>
            onChange("faculty", event.target.value as Faculty)
          }
        >
          {FACULTIES.map((faculty) => (
            <option key={faculty} value={faculty}>
              {FACULTY_LABEL[faculty]}
            </option>
          ))}
        </SelectField>
        <SelectField
          id="course-semester"
          label="Recommended semester"
          required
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
      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <CheckboxGroupField
          id="course-majors"
          legend="Majors"
          required
          options={MAJOR_OPTIONS}
          selected={values.majors}
          error={errorFor("majors")}
          onChange={(majors) => onChange("majors", majors)}
        />
        <CheckboxGroupField
          id="course-seasons"
          legend="Offered in"
          required
          options={SEASON_OPTIONS}
          selected={values.offeringSeasons}
          error={errorFor("offeringSeasons")}
          onChange={(seasons) => onChange("offeringSeasons", seasons)}
        />
      </div>
    </SectionCard>
  );
}
