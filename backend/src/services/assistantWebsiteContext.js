/**
 * @file assistantWebsiteContext.js
 * @description Static, shared knowledge context describing the entire Jadwal
 * (GUC Academic Advising & Scheduling Portal) website. Loaded once at backend
 * startup and shared across all users and chat sessions so No'ta understands
 * every major feature, workflow, role area, and UI control.
 */

const { Role } = require("../models/enums");

const WEBSITE_CONTEXT = Object.freeze({
  platform: {
    name: "Jadwal",
    institution: "German University in Cairo (GUC)",
    purpose:
      "University academic advising, course offering, group scheduling, graduation planning, and student request management portal.",
    assistantName: "No'ta",
  },
  roles: Object.freeze({
    [Role.STUDENT]: {
      summary:
        "Students view courses, schedules, campus rooms, and notifications. Normal-track students can switch tutorial/lab groups; Advising-track students also manage academic history, transcripts, graduation plans, advising preferences, extra credit hours, and financials.",
      keyAreas: [
        "Dashboard (/student): Overview of GPA, alerts, probation/advising status, and quick links.",
        "Courses (/student/courses): Registered and available courses with search.",
        "My Schedule (/student/schedule): Weekly timetable with PDF download and print.",
        "Campus Map (/student/campus-map): Interactive 3D GUC campus map and hall/room locator (e.g., H12, C7.301).",
        "Switch Tutorials (/student/switch-groups, NORMAL students): Swap tutorial/lab slots.",
        "Advising Track (/student/academic-history, /student/graduation-plan, /student/transcript with PDF export, /student/preferences, /student/advisor, /student/financials, /student/financials/extra-hours).",
      ],
    },
    [Role.ADVISOR]: {
      summary:
        "Academic advisors monitor assigned advisees, review graduation plans, and approve or reject student slot change requests.",
      keyAreas: [
        "Dashboard (/advisor): Advisor workload summary and pending items.",
        "Advising Students (/advisor/students): Filterable advisee directory (search, advisor, major, reason, status, request).",
        "Slot Changes (/advisor/slot-changes): Review tutorial/lab slot change requests.",
        "Graduation Plans (/advisor/graduation-plans): Inspect and manage advisee graduation plans.",
      ],
    },
    [Role.COORDINATOR]: {
      summary:
        "Program coordinators manage group schedules, schedule templates, advisor assignments, and review escalated requests (course removals, exit exams, extra hours, slot changes, graduation plans, and finance records).",
      keyAreas: [
        "Dashboard (/coordinator): Coordinator overview and pending queues.",
        "Students (/coordinator/students): Full student directory with multi-field filtering.",
        "Group Schedules (/coordinator/group-schedules) & Template Schedules (/coordinator/schedule-templates): Build and publish timetables.",
        "Schedule History (/coordinator/schedule-history): Audit past schedule changes with CSV/PDF export.",
        "Request Queues: Course Removal (/coordinator/removal-requests), Exit Exams (/coordinator/exit-exams), Extra Hours (/coordinator/extra-hours), Slot Changes (/coordinator/slot-changes), Graduation Plans (/coordinator/graduation-plans).",
        "Advisors (/coordinator/advisors) & Finance (/coordinator/finance with CSV/PDF export).",
      ],
    },
    [Role.ADMINISTRATOR]: {
      summary:
        "Administrators manage system-wide academic terms, master course catalog (including CSV import), semester course offerings, student accounts (activation/deactivation, probation), schedules, and finance.",
      keyAreas: [
        "Dashboard (/admin): System-wide administration overview.",
        "Students (/admin/students): Student directory, account activation/deactivation, and probation controls.",
        "Academic Terms (/admin/terms): Create/activate semesters and advising/swap deadlines.",
        "Courses (/admin/courses) & Course Import (/admin/courses/import): Manage master courses and bulk CSV imports.",
        "Course Offerings (/admin/offerings): Open and edit semester course offerings and sections.",
        "Schedules (/admin/schedules) & Finance (/admin/finance): System schedule history and extra-hours financial records (with CSV/PDF export).",
      ],
    },
  }),
  globalFeatures: Object.freeze({
    notificationsAndProfile: [
      "Notifications (/notifications): Inbox of all account notifications and alerts.",
      "Profile (/profile): Account details, password change, theme picker, sidebar mode, and notification popups toggle.",
    ],
    uiControls: [
      "Themes: espresso (default), light, sage, dark.",
      "Popups: Notification and assistant popups can be disabled/enabled or dismissed.",
      "List Controls: SearchFilterBar + FilterPopover support search (`q`) and multi-field filtering across list pages.",
      "Exports: Pages such as My Schedule, Transcript, Schedule History, and Extra-Hours Financial Records support PDF and/or CSV exports.",
    ],
  }),
});

/**
 * Pre-serialized prompt block built once at startup and shared across all users.
 */
const WEBSITE_CONTEXT_PROMPT_BLOCK = `Shared Jadwal Website Context (applies to all users; always enforce the current user's role and navigationPages):\n${JSON.stringify(WEBSITE_CONTEXT)}`;

module.exports = {
  WEBSITE_CONTEXT,
  WEBSITE_CONTEXT_PROMPT_BLOCK,
};
