import { ROLE_HOME, type Role } from "@/lib/auth-types";

export interface NavItem {
  label: string;
  /** Route to open. Items without one are placeholders and do nothing yet. */
  to?: string;
}

/** The Administrator's academic terms list; new/edit pages live under it. */
export const ADMIN_TERMS_ROUTE = "/admin/terms";

/** The Administrator's course catalogue; new/edit pages live under it. */
export const ADMIN_COURSES_ROUTE = "/admin/courses";

/** The Administrator's course offerings; new/edit pages live under it. */
export const ADMIN_OFFERINGS_ROUTE = "/admin/offerings";

/**
 * Navigation per role, shared by the sidebar and the mobile nav.
 * To add a section: add one entry here and one <Route> in App.tsx.
 */
const NAV_ITEMS: Record<Role, readonly NavItem[]> = {
  STUDENT: [
    { label: "Dashboard", to: ROLE_HOME.STUDENT },
    { label: "Courses", to: "/student/courses" },
    { label: "My schedule" },
    { label: "Assignments" },
    { label: "Grades" },
    { label: "Messages" },
  ],
  ADVISOR: [
    { label: "Dashboard", to: ROLE_HOME.ADVISOR },
    { label: "My students" },
    { label: "Messages" },
  ],
  COORDINATOR: [
    { label: "Dashboard", to: ROLE_HOME.COORDINATOR },
    { label: "Students", to: "/coordinator/students" },
    { label: "Schedules", to: "/coordinator/schedules" },
    { label: "Advisors" },
    { label: "Courses" },
    { label: "Messages" },
  ],
  ADMINISTRATOR: [
    { label: "Dashboard", to: ROLE_HOME.ADMINISTRATOR },
    { label: "Users", to: "/admin/users" },
    { label: "Academic terms", to: ADMIN_TERMS_ROUTE },
    { label: "Courses", to: ADMIN_COURSES_ROUTE },
    { label: "Course offerings", to: ADMIN_OFFERINGS_ROUTE },
  ],
};

/** The logged-in user's own profile page, opened from the sidebar's user card. */
export const PROFILE_ROUTE = "/profile";

export function getNavItems(role: Role): readonly NavItem[] {
  return NAV_ITEMS[role];
}

/** The home route of a role is matched exactly so it isn't active on its sub-pages. */
export function isHomeRoute(to: string): boolean {
  return Object.values(ROLE_HOME).includes(to);
}
