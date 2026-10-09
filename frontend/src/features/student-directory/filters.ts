import type { DirectoryStudent } from "./api";

export interface DirectoryFilters {
  studentType: string;
  assignedAdvisor: string;
  major: string;
  currentSemester: string;
  academicStanding: string;
  workflowStatus: string;
  blockingStep: string;
  accountStatus: string;
}

export const EMPTY_DIRECTORY_FILTERS: DirectoryFilters = {
  studentType: "",
  assignedAdvisor: "",
  major: "",
  currentSemester: "",
  academicStanding: "",
  workflowStatus: "",
  blockingStep: "",
  accountStatus: "",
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
      !filters.assignedAdvisor ||
      (filters.assignedAdvisor === "__UNASSIGNED__"
        ? !profile.assignedAdvisor
        : profile.assignedAdvisor?.id === filters.assignedAdvisor);
    const matchesBlockingStep =
      !filters.blockingStep ||
      (filters.blockingStep === "__NONE__"
        ? !profile.blockingStep
        : profile.blockingStep?.text === filters.blockingStep);

    return (
      matchesSearch &&
      matchesAdvisor &&
      matchesBlockingStep &&
      (!filters.studentType || profile.studentType === filters.studentType) &&
      (!filters.major || profile.major === filters.major) &&
      (!filters.currentSemester ||
        profile.currentSemester === Number(filters.currentSemester)) &&
      (!filters.academicStanding ||
        profile.academicStanding === filters.academicStanding) &&
      (!filters.workflowStatus ||
        profile.workflowStatus === filters.workflowStatus) &&
      (!filters.accountStatus ||
        student.isActive === (filters.accountStatus === "ACTIVE"))
    );
  });
}

/** Filters set plus the search if there is one: the number shown on the filter button. */
export function countActiveDirectoryFilters(
  searchTerm: string,
  filters: DirectoryFilters,
) {
  return (
    Object.values(filters).filter(Boolean).length + (searchTerm.trim() ? 1 : 0)
  );
}
