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
          id="course-lectures"
          label="Lecture credit hours"
          placeholder="2, 1"
          value={values.lectures}
          error={errorFor("lectures")}
          onChange={(event) => onChange("lectures", event.target.value)}
        />
        <TextField
          id="course-tutorials"
          label="Tutorial credit hours"
          placeholder="1, 1"
          value={values.tutorials}
          error={errorFor("tutorials")}
          onChange={(event) => onChange("tutorials", event.target.value)}
        />
        <TextField
          id="course-labs"
          label="Lab credit hours"
          placeholder="2"
          value={values.labs}
          error={errorFor("labs")}
          onChange={(event) => onChange("labs", event.target.value)}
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
