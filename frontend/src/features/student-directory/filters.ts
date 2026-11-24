import type { DirectoryStudent } from "./api";

export type DirectoryArrayFilterKey =
  | "studentType"
  | "assignedAdvisor"
  | "major"
  | "currentSemester"
  | "academicStanding"
  | "workflowStatus"
  | "blockingStep"
  | "accountStatus";

export interface DirectoryFilters {
  studentType: string[];
  assignedAdvisor: string[];
  major: string[];
  currentSemester: string[];
  academicStanding: string[];
  workflowStatus: string[];
  blockingStep: string[];
  accountStatus: string[];
  onlyPendingWork?: boolean;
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
  onlyPendingWork: false,
};

export function filterDirectoryStudents(
  students: DirectoryStudent[],
  searchTerm: string,
  filters: DirectoryFilters,
) {
  const normalizedSearch = searchTerm.trim().toLocaleLowerCase();
  const safeStudents = students ?? [];

  return safeStudents.filter((student) => {
    const profile = student?.studentProfile;
    const matchesSearch =
      !normalizedSearch ||
      [profile?.studentId, student?.fullName, student?.email].some((value) =>
        value?.toLocaleLowerCase().includes(normalizedSearch),
      );

    const matchesAdvisor =
      (filters.assignedAdvisor?.length ?? 0) === 0 ||
      filters.assignedAdvisor.some((adv) =>
        adv === "__UNASSIGNED__" || adv === "UNASSIGNED"
          ? !profile?.assignedAdvisor
          : profile?.assignedAdvisor?.id === adv ||
            profile?.assignedAdvisor?.fullName === adv,
      );

    const matchesBlockingStep =
      (filters.blockingStep?.length ?? 0) === 0 ||
      filters.blockingStep.some((step) =>
        step === "__NONE__" || step === "NONE"
          ? !profile?.blockingStep || (profile?.blockingStep?.by as string | undefined) === "NONE"
          : profile?.blockingStep?.text === step ||
            profile?.blockingStep?.by === step,
      );

    const matchesStudentType =
      (filters.studentType?.length ?? 0) === 0 ||
      (profile?.studentType &&
        filters.studentType.includes(profile.studentType));

    const matchesMajor =
      (filters.major?.length ?? 0) === 0 ||
      (profile?.major && filters.major.includes(profile.major));

    const matchesSemester =
      (filters.currentSemester?.length ?? 0) === 0 ||
      (profile?.currentSemester !== undefined &&
        filters.currentSemester.includes(String(profile.currentSemester)));

    const matchesStanding =
      (filters.academicStanding?.length ?? 0) === 0 ||
      (profile?.academicStanding &&
        filters.academicStanding.includes(profile.academicStanding));

    const matchesWorkflow =
      (filters.workflowStatus?.length ?? 0) === 0 ||
      (profile?.workflowStatus &&
        filters.workflowStatus.includes(profile.workflowStatus));

    const matchesAccountStatus =
      (filters.accountStatus?.length ?? 0) === 0 ||
      (filters.accountStatus.includes("ACTIVE") && student.isActive) ||
      (filters.accountStatus.includes("INACTIVE") && !student.isActive);

    const isPending =
      (profile?.studentType === "ADVISING" &&
        profile?.workflowStatus !== "PROCESSED") ||
      (profile?.studentType === "NORMAL" &&
        profile?.workflowStatus === "SWAP_REQUEST_OPEN") ||
      Boolean(
        profile?.blockingStep &&
        profile?.blockingStep?.by &&
        (profile?.blockingStep?.by as string | undefined) !== "NONE" &&
        profile?.blockingStep?.text !== "None",
      );

    const matchesPendingWork = !filters.onlyPendingWork || isPending;

    return (
      matchesSearch &&
      matchesAdvisor &&
      matchesBlockingStep &&
      matchesStudentType &&
      matchesMajor &&
      matchesSemester &&
      matchesStanding &&
      matchesWorkflow &&
      matchesAccountStatus &&
      matchesPendingWork
    );
  });
}

/** Filters set plus the search if there is one: the number shown on the filter button. */
export function countActiveDirectoryFilters(
  searchTerm: string,
  filters: DirectoryFilters,
) {
  if (!filters) return searchTerm.trim() ? 1 : 0;
  const filterCount = Object.entries(filters).reduce(
    (sum, [key, val]) => {
      if (key === "onlyPendingWork") return sum + (val ? 1 : 0);
      if (Array.isArray(val)) return sum + val.length;
      return sum + (val ? 1 : 0);
    },
    0,
  );
  return filterCount + (searchTerm.trim() ? 1 : 0);
}
