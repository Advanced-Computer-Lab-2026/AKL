import { useOutletContext } from "react-router";

/** The student whose pages are open, as StudentWorkspaceLayout loaded them. */
export interface WorkspaceStudent {
  fullName: string;
  /** The GUC student ID, "64-12345"; null if the student has none. */
  studentId: string | null;
  email: string;
  isActive: boolean;
  /** Keeps the header's account badge current after a tab changes it. */
  onAccountStatusChange?: (isActive: boolean) => void;
}

/**
 * The student shown by the surrounding StudentWorkspaceLayout, for its tabs;
 * null while it loads (or outside the layout).
 */
export function useWorkspaceStudent() {
  return useOutletContext<WorkspaceStudent | null | undefined>() ?? null;
}
