import { MultiSelectField } from "@/components/MultiSelectField";
import type { AdvisorOption, DirectoryStudent } from "../api";
import { formatDirectoryLabel, formatDirectoryMajor } from "../labels";
import type { DirectoryArrayFilterKey, DirectoryFilters } from "../filters";

interface StudentDirectoryFiltersProps {
  students: DirectoryStudent[];
  /** Every advisor from the database. */
  advisors: readonly AdvisorOption[];
  value: DirectoryFilters;
  onChange: (field: DirectoryArrayFilterKey, value: string[]) => void;
}

interface FilterOption {
  value: string;
  label: string;
}

interface FilterSelectProps {
  id: DirectoryArrayFilterKey;
  label: string;
  value: string[];
  options: FilterOption[];
  onChange: (value: string[]) => void;
}

function FilterSelect({
  id,
  label,
  value,
  options,
  onChange,
}: FilterSelectProps) {
  return (
    <MultiSelectField
      id={`student-filter-${id}`}
      label={label}
      value={value}
      options={options}
      placeholder="All"
      onChange={onChange}
    />
  );
}

function uniqueOptions(values: string[], format: (value: string) => string) {
  return [...new Set(values)]
    .sort((left, right) => left.localeCompare(right))
    .map((value) => ({ value, label: format(value) }));
}

export function StudentDirectoryFilters({
  students = [],
  advisors: allAdvisors = [],
  value,
  onChange,
}: StudentDirectoryFiltersProps) {
  const safeStudents = students ?? [];
  const safeAdvisors = allAdvisors ?? [];

  // Every advisor from the database, plus any seen in the list (so none is missing).
  const advisors = new Map<string, { fullName: string; isRemoved: boolean }>();
  for (const advisor of safeAdvisors) {
    if (advisor?.id) {
      advisors.set(advisor.id, {
        fullName: advisor.fullName,
        isRemoved: advisor.isRemoved,
      });
    }
  }
  for (const student of safeStudents) {
    const advisor = student?.studentProfile?.assignedAdvisor;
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
      safeStudents
        .map((student) => student?.studentProfile?.currentSemester)
        .filter((sem): sem is number => typeof sem === "number"),
    ),
  ]
    .sort((left, right) => left - right)
    .map((semester) => ({ value: String(semester), label: String(semester) }));

  const blockingSteps = uniqueOptions(
    safeStudents
      .map((student) => student?.studentProfile?.blockingStep?.text)
      .filter((step): step is string => Boolean(step)),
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
          safeStudents
            .map((student) => student?.studentProfile?.major)
            .filter((m): m is string => Boolean(m)),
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
          safeStudents
            .map((student) => student?.studentProfile?.workflowStatus)
            .filter((st): st is string => Boolean(st)),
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
