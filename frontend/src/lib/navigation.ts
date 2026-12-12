import type { LucideIcon } from "lucide-react";
import {
  ArrowLeftRight,
  BookOpen,
  Calendar,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ClockPlus,
  DoorOpen,
  FileCheck,
  FileMinus,
  FileText,
  GraduationCap,
  HandHelping,
  History,
  Layers,
  LayoutDashboard,
  MapPinned,
  MessageSquare,
  Replace,
  SlidersHorizontal,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";

import { ROLE_HOME, type Role, type StudentProfile } from "@/lib/auth-types";
import { CAMPUS_MAP_PATH } from "@/lib/campusRooms";
import {
  COORDINATOR_EXIT_EXAMS_PATH,
  COORDINATOR_GRADUATION_PLANS_PATH,
  COORDINATOR_ROOM_REQUESTS_PATH,
  COORDINATOR_SCHEDULE_HISTORY_PATH,
  COORDINATOR_FINANCE_PATH,
  COORDINATOR_TUTOR_REQUESTS_PATH,
  ADMIN_FINANCE_PATH,
  ADMIN_SCHEDULES_PATH,
  GRADUATION_PLANS_PATH,
  MY_ACADEMIC_HISTORY_PATH,
  MY_GRADUATION_PLAN_PATH,
  MY_ROOM_RESERVATION_PATH,
  MY_TRANSCRIPT_PATH,
  MY_PREFERENCES_PATH,
  MY_SWITCH_GROUPS_PATH,
  MY_FINANCIALS_PATH,
  MESSAGES_PATH,
  PEER_TUTORING_PATH,
  slotChangesPath,
} from "@/lib/routes";

export interface NavItem {
  label: string;
  /** Route to open. Items without one are placeholders and do nothing yet. */
  to?: string;
  /** Functional icon representing the button. */
  icon: LucideIcon;
  /** Only shown to advising students. */
  advisingOnly?: boolean;
  /** Only shown to normal (not advising) students. */
  normalOnly?: boolean;
  /** Makes this item a collapsible group; the group itself has no route. */
  children?: readonly NavItem[];
}

/** Leaf links only, for the mobile nav which has no collapsibles. */
export function flattenNavItems(items: readonly NavItem[]): NavItem[] {
  return items.flatMap((item) => item.children ?? [item]);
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
    { label: "Dashboard", to: ROLE_HOME.STUDENT, icon: LayoutDashboard },
    { label: "Courses", to: "/student/courses", icon: BookOpen },
    {
      label: "Academic History",
      to: MY_ACADEMIC_HISTORY_PATH,
      icon: History,
      advisingOnly: true,
    },
    {
      label: "Graduation plan",
      to: MY_GRADUATION_PLAN_PATH,
      icon: GraduationCap,
      advisingOnly: true,
    },
    {
      label: "Transcript",
      to: MY_TRANSCRIPT_PATH,
      icon: FileText,
      advisingOnly: true,
    },
    {
      label: "Preferences",
      to: MY_PREFERENCES_PATH,
      icon: SlidersHorizontal,
      advisingOnly: true,
    },
    {
      label: "Financials",
      to: MY_FINANCIALS_PATH,
      icon: Wallet,
      advisingOnly: true,
    },
    { label: "My Schedule", to: "/student/schedule", icon: Calendar },
    { label: "Reserve a Room", to: MY_ROOM_RESERVATION_PATH, icon: DoorOpen },
    { label: "Campus Map", to: CAMPUS_MAP_PATH, icon: MapPinned },
    { label: "Peer Tutoring", to: PEER_TUTORING_PATH, icon: HandHelping },
    { label: "Messages", to: MESSAGES_PATH, icon: MessageSquare },
    {
      label: "Switch Tutorials",
      to: MY_SWITCH_GROUPS_PATH,
      icon: ArrowLeftRight,
      normalOnly: true,
    },
  ],
  ADVISOR: [
    { label: "Dashboard", to: ROLE_HOME.ADVISOR, icon: LayoutDashboard },
    { label: "Advising Students", to: "/advisor/students", icon: Users },
    { label: "Slot Changes", to: slotChangesPath("ADVISOR"), icon: Replace },
    {
      label: "Graduation Plans",
      to: GRADUATION_PLANS_PATH,
      icon: GraduationCap,
    },
    { label: "Messages", to: MESSAGES_PATH, icon: MessageSquare },
  ],
  COORDINATOR: [
    { label: "Dashboard", to: ROLE_HOME.COORDINATOR, icon: LayoutDashboard },
    { label: "Students", to: "/coordinator/students", icon: Users },
    {
      label: "Group Schedules",
      to: "/coordinator/group-schedules",
      icon: CalendarDays,
    },
    {
      label: "Template Schedules",
      to: "/coordinator/schedule-templates",
      icon: CalendarRange,
    },
    {
      label: "Schedule History",
      to: COORDINATOR_SCHEDULE_HISTORY_PATH,
      icon: History,
    },
    {
      label: "Course Removal",
      to: "/coordinator/removal-requests",
      icon: FileMinus,
    },
    {
      label: "Exit Exams",
      to: COORDINATOR_EXIT_EXAMS_PATH,
      icon: FileCheck,
    },
    {
      label: "Extra Hours",
      to: COORDINATOR_EXTRA_HOURS_ROUTE,
      icon: ClockPlus,
    },
    {
      label: "Room Requests",
      to: COORDINATOR_ROOM_REQUESTS_PATH,
      icon: DoorOpen,
    },
    {
      label: "Slot Changes",
      to: slotChangesPath("COORDINATOR"),
      icon: Replace,
    },
    {
      label: "Tutor Requests",
      to: COORDINATOR_TUTOR_REQUESTS_PATH,
      icon: HandHelping,
    },
    {
      label: "Graduation Plans",
      to: COORDINATOR_GRADUATION_PLANS_PATH,
      icon: GraduationCap,
    },
    { label: "Advisors", to: "/coordinator/advisors", icon: UserCheck },
    { label: "Finance", to: COORDINATOR_FINANCE_PATH, icon: Wallet },
    { label: "Messages", to: MESSAGES_PATH, icon: MessageSquare },
  ],
  ADMINISTRATOR: [
    { label: "Dashboard", to: ROLE_HOME.ADMINISTRATOR, icon: LayoutDashboard },
    { label: "Students", to: "/admin/students", icon: Users },
    { label: "Academic Terms", to: ADMIN_TERMS_ROUTE, icon: CalendarClock },
    { label: "Courses", to: ADMIN_COURSES_ROUTE, icon: BookOpen },
    { label: "Course Offerings", to: ADMIN_OFFERINGS_ROUTE, icon: Layers },
    { label: "Schedules", to: ADMIN_SCHEDULES_PATH, icon: History },
    { label: "Finance", to: ADMIN_FINANCE_PATH, icon: Wallet },
    { label: "Messages", to: MESSAGES_PATH, icon: MessageSquare },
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
