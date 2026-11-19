import type { DirectoryStudent } from "./api";

export interface DirectoryFilters {
  studentType: string[];
  assignedAdvisor: string[];
  major: string[];
  currentSemester: string[];
  academicStanding: string[];
  workflowStatus: string[];
  blockingStep: string[];
  accountStatus: string[];
}

export const EMPTY_DIRECTORY_FILTERS: DirectoryFilters = {
  studentType: [],
  assignedAdvisor: [],
  major: [],
  currentSemester: [],
  academicStanding: [],
  workflowStatus: [],
  blockingStep: [],
  accountStatus: [],
};

export function filterDirectoryStudents(
  students: DirectoryStudent[],
  searchTerm: string,
  filters: DirectoryFilters,
) {
  const normalizedSearch = searchTerm.trim().toLocaleLowerCase();

  return students.filter((student) => {
    const profile = student.studentProfile;
    const matchesSearch =
      !normalizedSearch ||
      [profile.studentId, student.fullName, student.email].some((value) =>
        value.toLocaleLowerCase().includes(normalizedSearch),
      );

    const matchesAdvisor =
      filters.assignedAdvisor.length === 0 ||
      filters.assignedAdvisor.some((adv) =>
        adv === "__UNASSIGNED__"
          ? !profile.assignedAdvisor
          : profile.assignedAdvisor?.id === adv,
      );

    const matchesBlockingStep =
      filters.blockingStep.length === 0 ||
      filters.blockingStep.some((step) =>
        step === "__NONE__"
          ? !profile.blockingStep
          : profile.blockingStep?.text === step,
      );

    const matchesStudentType =
      filters.studentType.length === 0 ||
      filters.studentType.includes(profile.studentType);

    const matchesMajor =
      filters.major.length === 0 ||
      filters.major.includes(profile.major);

    const matchesSemester =
      filters.currentSemester.length === 0 ||
      filters.currentSemester.includes(String(profile.currentSemester));

    const matchesStanding =
      filters.academicStanding.length === 0 ||
      filters.academicStanding.includes(profile.academicStanding);

    const matchesWorkflow =
      filters.workflowStatus.length === 0 ||
      filters.workflowStatus.includes(profile.workflowStatus);

    const matchesAccountStatus =
      filters.accountStatus.length === 0 ||
      (filters.accountStatus.includes("ACTIVE") && student.isActive) ||
      (filters.accountStatus.includes("INACTIVE") && !student.isActive);

    return (
      matchesSearch &&
      matchesAdvisor &&
      matchesBlockingStep &&
      matchesStudentType &&
      matchesMajor &&
      matchesSemester &&
      matchesStanding &&
      matchesWorkflow &&
      matchesAccountStatus
    );
  });
}

/** Filters set plus the search if there is one: the number shown on the filter button. */
export function countActiveDirectoryFilters(
  searchTerm: string,
  filters: DirectoryFilters,
) {
  const filterCount = Object.values(filters).reduce(
    (sum, arr) => sum + (Array.isArray(arr) ? arr.length : arr ? 1 : 0),
    0,
  );
  return filterCount + (searchTerm.trim() ? 1 : 0);
}
