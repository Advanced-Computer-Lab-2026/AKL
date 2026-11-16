import { ROLE_HOME, type Role, type StudentProfile } from "@/lib/auth-types";
import {
  COORDINATOR_GRADUATION_PLANS_PATH,
  GRADUATION_PLANS_PATH,
  MY_ACADEMIC_HISTORY_PATH,
  MY_TRANSCRIPT_PATH,
  MY_PREFERENCES_PATH,
  MY_SWITCH_GROUPS_PATH,
  MY_WALLET_PATH,
} from "@/lib/routes";

export interface NavItem {
  label: string;
  /** Route to open. Items without one are placeholders and do nothing yet. */
  to?: string;
  /** Only shown to advising students. */
  advisingOnly?: boolean;
  /** Only shown to normal (not advising) students. */
  normalOnly?: boolean;
}

/** The Administrator's academic terms list; new/edit pages live under it. */
export const ADMIN_TERMS_ROUTE = "/admin/terms";

/** The Administrator's course catalogue; new/edit pages live under it. */
export const ADMIN_COURSES_ROUTE = "/admin/courses";

/** The Administrator's course offerings; new/edit pages live under it. */
export const ADMIN_OFFERINGS_ROUTE = "/admin/offerings";

/** The Coordinator's list of extra-hours requests (#84). */
export const COORDINATOR_EXTRA_HOURS_ROUTE = "/coordinator/extra-hours";

/**
 * Navigation per role, shared by the sidebar and the mobile nav.
 * To add a section: add one entry here and one <Route> in App.tsx.
 */
const NAV_ITEMS: Record<Role, readonly NavItem[]> = {
  STUDENT: [
    { label: "Extra hours", to: "/extra-hours", advisingOnly: true },
    { label: "Dashboard", to: ROLE_HOME.STUDENT },
    { label: "Courses", to: "/student/courses" },
    {
      label: "Academic history",
      to: MY_ACADEMIC_HISTORY_PATH,
      advisingOnly: true,
    },
    { label: "Transcript", to: MY_TRANSCRIPT_PATH, advisingOnly: true },
    { label: "Preferences", to: MY_PREFERENCES_PATH, advisingOnly: true },
    { label: "Wallet", to: MY_WALLET_PATH, advisingOnly: true },
    { label: "My Schedule", to: "/student/schedule" },
    { label: "Switch groups", to: MY_SWITCH_GROUPS_PATH, normalOnly: true },
    { label: "Assignments" },
    { label: "Grades" },
    { label: "Messages" },
  ],
  ADVISOR: [
    { label: "Extra hours", to: "/extra-hours" },
    { label: "Dashboard", to: ROLE_HOME.ADVISOR },
    { label: "Advising Students", to: "/advisor/students" },
    { label: "Graduation Plans", to: GRADUATION_PLANS_PATH },
    { label: "Messages" },
  ],
  COORDINATOR: [
    { label: "Extra hours", to: "/extra-hours" },
    { label: "Dashboard", to: ROLE_HOME.COORDINATOR },
    { label: "Students", to: "/coordinator/students" },
    { label: "Removal Requests", to: "/coordinator/removal-requests" },
    { label: "Extra-hours Requests", to: COORDINATOR_EXTRA_HOURS_ROUTE },
    { label: "Graduation Plans", to: COORDINATOR_GRADUATION_PLANS_PATH },
    { label: "Group Schedules", to: "/coordinator/group-schedules" },
    { label: "Template Schedules", to: "/coordinator/schedule-templates" },
    { label: "Advisors", to: "/coordinator/advisors" },
    { label: "Assignment", to: "/coordinator/assignment" },
    { label: "Courses" },
    { label: "Messages" },
  ],
  ADMINISTRATOR: [
    { label: "Dashboard", to: ROLE_HOME.ADMINISTRATOR },
    { label: "Students", to: "/admin/students" },
    { label: "Academic Terms", to: ADMIN_TERMS_ROUTE },
    { label: "Courses", to: ADMIN_COURSES_ROUTE },
    { label: "Course Offerings", to: ADMIN_OFFERINGS_ROUTE },
  ],
};

/** The logged-in user's own profile page, opened from the sidebar's user card. */
export const PROFILE_ROUTE = "/profile";

/** The logged-in user's notification inbox. */
export const NOTIFICATIONS_ROUTE = "/notifications";

export function getNavItems(
  role: Role,
  studentType?: StudentProfile["studentType"],
): readonly NavItem[] {
  return NAV_ITEMS[role].filter(
    (item) =>
      (!item.advisingOnly || studentType === "ADVISING") &&
      (!item.normalOnly || studentType === "NORMAL"),
  );
}

/** The home route of a role is matched exactly so it isn't active on its sub-pages. */
export function isHomeRoute(to: string): boolean {
  return Object.values(ROLE_HOME).includes(to);
}
