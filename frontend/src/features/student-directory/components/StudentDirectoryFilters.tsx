import { Select } from "@/components/ui/select";
import type { AdvisorOption, DirectoryStudent } from "../api";
import { formatDirectoryLabel, formatDirectoryMajor } from "../labels";
import type { DirectoryFilters } from "../filters";

interface StudentDirectoryFiltersProps {
  students: DirectoryStudent[];
  /** Every advisor from the database. */
  advisors: readonly AdvisorOption[];
  value: DirectoryFilters;
  onChange: (field: keyof DirectoryFilters, value: string) => void;
}

interface FilterOption {
  value: string;
  label: string;
}

interface FilterSelectProps {
  id: keyof DirectoryFilters;
  label: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
}

function FilterSelect({
  id,
  label,
  value,
  options,
  onChange,
}: FilterSelectProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`student-filter-${id}`} className="text-sm font-semibold">
        {label}
      </label>
      <Select
        id={`student-filter-${id}`}
        className="h-11 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">All</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </div>
  );
}

function uniqueOptions(values: string[], format: (value: string) => string) {
  return [...new Set(values)]
    .sort((left, right) => left.localeCompare(right))
    .map((value) => ({ value, label: format(value) }));
}

export function StudentDirectoryFilters({
  students,
  advisors: allAdvisors,
  value,
  onChange,
}: StudentDirectoryFiltersProps) {
  // Every advisor from the database, plus any seen in the list (so none is missing).
  const advisors = new Map<string, { fullName: string; isRemoved: boolean }>();
  for (const advisor of allAdvisors) {
    advisors.set(advisor.id, {
      fullName: advisor.fullName,
      isRemoved: advisor.isRemoved,
    });
  }
  for (const student of students) {
    const advisor = student.studentProfile.assignedAdvisor;
    if (advisor && !advisors.has(advisor.id)) {
      advisors.set(advisor.id, {
        fullName: advisor.fullName,
        isRemoved: false,
      });
    }
  }

  const advisorOptions = [
    ...[...advisors.entries()]
      .sort(([, left], [, right]) =>
        left.fullName.localeCompare(right.fullName),
      )
      .map(([id, advisor]) => ({
        value: id,
        label: advisor.isRemoved
          ? `${advisor.fullName} (removed)`
          : advisor.fullName,
      })),
    { value: "__UNASSIGNED__", label: "Unassigned" },
  ];

  // Just the numbers (1, 2, 4, 5), read from the students themselves.
  const semesterOptions = [
    ...new Set(
      students.map((student) => student.studentProfile.currentSemester),
    ),
  ]
    .sort((left, right) => left - right)
    .map((semester) => ({ value: String(semester), label: String(semester) }));

  const blockingSteps = uniqueOptions(
    students
      .map((student) => student.studentProfile.blockingStep?.text)
      .filter((step): step is string => step !== undefined),
    (text) => text,
  );

  return (
    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
      <FilterSelect
        id="studentType"
        label="Student type"
        value={value.studentType}
        options={[
          { value: "NORMAL", label: "Normal" },
          { value: "ADVISING", label: "Advising" },
        ]}
        onChange={(next) => onChange("studentType", next)}
      />
      <FilterSelect
        id="assignedAdvisor"
        label="Assigned advisor"
        value={value.assignedAdvisor}
        options={advisorOptions}
        onChange={(next) => onChange("assignedAdvisor", next)}
      />
      <FilterSelect
        id="major"
        label="Major"
        value={value.major}
        options={uniqueOptions(
          students.map((student) => student.studentProfile.major),
          formatDirectoryMajor,
        )}
        onChange={(next) => onChange("major", next)}
      />
      <FilterSelect
        id="currentSemester"
        label="Current semester"
        value={value.currentSemester}
        options={semesterOptions}
        onChange={(next) => onChange("currentSemester", next)}
      />
      <FilterSelect
        id="academicStanding"
        label="Academic standing"
        value={value.academicStanding}
        options={[
          { value: "GOOD_ACADEMIC_STANDING", label: "Good academic standing" },
          { value: "PROBATION", label: "Probation" },
        ]}
        onChange={(next) => onChange("academicStanding", next)}
      />
      <FilterSelect
        id="workflowStatus"
        label="Workflow status"
        value={value.workflowStatus}
        options={uniqueOptions(
          students.map((student) => student.studentProfile.workflowStatus),
          formatDirectoryLabel,
        )}
        onChange={(next) => onChange("workflowStatus", next)}
      />
      <FilterSelect
        id="blockingStep"
        label="Blocking step"
        value={value.blockingStep}
        options={[
          { value: "__NONE__", label: "No blocking step" },
          ...blockingSteps,
        ]}
        onChange={(next) => onChange("blockingStep", next)}
      />
      <FilterSelect
        id="accountStatus"
        label="Account status"
        value={value.accountStatus}
        options={[
          { value: "ACTIVE", label: "Active" },
          { value: "INACTIVE", label: "Inactive" },
        ]}
        onChange={(next) => onChange("accountStatus", next)}
      />
    </div>
  );
}
