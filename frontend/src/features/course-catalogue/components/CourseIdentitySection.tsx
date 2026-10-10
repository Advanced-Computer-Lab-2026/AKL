import { SectionCard } from "@/components/SectionCard";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";

import {
  COURSE_TYPE_LABEL,
  COURSE_TYPES,
  FACULTIES,
  FACULTY_LABEL,
} from "../labels";
import type { CourseType, Faculty } from "../types";
import type { CourseSectionProps } from "./sectionProps";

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
          placeholder="CSEN 301"
          autoComplete="off"
          value={values.code}
          error={errorFor("code")}
          onChange={(event) => onChange("code", event.target.value)}
        />
        <TextField
          id="course-name"
          label="Name"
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
      </div>
    </SectionCard>
  );
}
