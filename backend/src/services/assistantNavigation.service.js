/**
 * @file assistantNavigation.service.js
 * @description Role-specific Jadwal navigation pages (mirroring frontend `navigation.ts`
 * and `App.tsx`) plus role-gated website capability metadata so No'ta can navigate
 * users to any permitted page and explain role restrictions accurately.
 */

const { Role, StudentType } = require("../models/enums");

const ROLE_DISPLAY_LABELS = {
  [Role.STUDENT]: "Students",
  [Role.ADVISOR]: "Advisors",
  [Role.COORDINATOR]: "Coordinators",
  [Role.ADMINISTRATOR]: "Administrators",
};

const STUDENT_COMMON_PAGES = [
  {
    label: "Dashboard",
    to: "/student",
    description: "Student home overview, alerts, GPA summary, and quick actions.",
    aliases: ["home", "student dashboard", "main", "overview"],
  },
  {
    label: "Courses",
    to: "/student/courses",
    description: "Browse courses, offerings, prerequisites, and course details.",
    aliases: ["course catalog", "browse courses", "offerings"],
  },
  {
    label: "My Schedule",
    to: "/student/schedule",
    description: "Weekly timetable of lectures, labs, and tutorials.",
    aliases: ["schedule", "timetable", "classes", "calendar"],
  },
  {
    label: "Campus Map",
    to: "/student/campus-map",
    description: "Interactive 3D GUC campus map and lecture hall/room locator.",
    aliases: ["map", "3d map", "rooms", "buildings", "halls"],
  },
  {
    label: "Notifications",
    to: "/notifications",
    description: "View all account notifications and announcements.",
    aliases: ["alerts", "inbox", "announcements"],
  },
  {
    label: "Profile",
    to: "/profile",
    description: "Account profile, password settings, and appearance preferences.",
    aliases: ["account", "settings", "password"],
  },
];

const STUDENT_ADVISING_PAGES = [
  {
    label: "Academic History",
    to: "/student/academic-history",
    description: "Past semester grades, GPA progression, and completed credits.",
    aliases: ["history", "grades", "past semesters"],
  },
  {
    label: "Graduation Plan",
    to: "/student/graduation-plan",
    description: "Multi-semester graduation plan and degree audit.",
    aliases: ["grad plan", "degree plan", "roadmap"],
  },
  {
    label: "Transcript",
    to: "/student/transcript",
    description: "Official academic transcript and GPA summary.",
    aliases: ["academic transcript", "gpa record"],
  },
  {
    label: "Preferences",
    to: "/student/preferences",
    description: "Course/slot registration preferences for advising.",
    aliases: ["registration preferences", "slot preferences"],
  },
  {
    label: "Advisor",
    to: "/student/advisor",
    description: "View your assigned academic advisor and advising details.",
    aliases: ["my advisor", "academic advisor"],
  },
  {
    label: "Financials",
    to: "/student/financials",
    description: "Tuition invoices, payments, and financial balance.",
    aliases: ["finance", "fees", "tuition", "payments", "bills"],
  },
  {
    label: "Extra Hours",
    to: "/student/financials/extra-hours",
    description: "Request extra credit hours beyond the standard semester limit.",
    aliases: ["credit overload", "extra credit hours"],
  },
];

const STUDENT_NORMAL_PAGES = [
  {
    label: "Switch Tutorials",
    to: "/student/switch-groups",
    description: "Request to switch tutorial or lab groups with another slot.",
    aliases: ["switch groups", "tutorial switch", "slot switch"],
  },
];

const NAV_PAGES_BY_ROLE = {
  [Role.ADVISOR]: [
    {
      label: "Dashboard",
      to: "/advisor",
      description: "Advisor home overview, advisees, and pending reviews.",
      aliases: ["home", "advisor dashboard", "overview"],
    },
    {
      label: "Advising Students",
      to: "/advisor/students",
      description: "List of assigned advisees, probation status, and profiles.",
      aliases: ["students", "advisees", "my students"],
    },
    {
      label: "Slot Changes",
      to: "/advisor/slot-changes",
      description: "Review and approve or reject student slot change requests.",
      aliases: ["slot change requests", "tutorial switches"],
    },
    {
      label: "Graduation Plans",
      to: "/advisor/graduation-plans",
      description: "Review and manage advisee graduation plans.",
      aliases: ["grad plans", "degree plans"],
    },
    {
      label: "Notifications",
      to: "/notifications",
      description: "View advisor notifications and alerts.",
      aliases: ["alerts", "inbox"],
    },
    {
      label: "Profile",
      to: "/profile",
      description: "Account profile and settings.",
      aliases: ["account", "settings"],
    },
  ],
  [Role.COORDINATOR]: [
    {
      label: "Dashboard",
      to: "/coordinator",
      description: "Coordinator home overview and pending queues.",
      aliases: ["home", "coordinator dashboard", "overview"],
    },
    {
      label: "Students",
      to: "/coordinator/students",
      description: "Browse and inspect students across the program.",
      aliases: ["student list", "all students"],
    },
    {
      label: "Group Schedules",
      to: "/coordinator/group-schedules",
      description: "Manage and publish group timetables.",
      aliases: ["schedules", "timetables", "groups"],
    },
    {
      label: "Template Schedules",
      to: "/coordinator/schedule-templates",
      description: "Create and edit reusable schedule templates.",
      aliases: ["schedule templates", "templates"],
    },
    {
      label: "Schedule History",
      to: "/coordinator/schedule-history",
      description: "Inspect past published schedules and revisions.",
      aliases: ["past schedules", "history"],
    },
    {
      label: "Course Removal",
      to: "/coordinator/removal-requests",
      description: "Review student course removal/drop requests.",
      aliases: ["removal requests", "drop requests"],
    },
    {
      label: "Exit Exams",
      to: "/coordinator/exit-exams",
      description: "Manage exit exam eligibility and records.",
      aliases: ["exams", "exit exam"],
    },
    {
      label: "Extra Hours",
      to: "/coordinator/extra-hours",
      description: "Approve or reject student extra credit hour requests.",
      aliases: ["extra credit hours", "overload requests"],
    },
    {
      label: "Slot Changes",
      to: "/coordinator/slot-changes",
      description: "Review and finalize student slot change requests.",
      aliases: ["slot change requests"],
    },
    {
      label: "Graduation Plans",
      to: "/coordinator/graduation-plans",
      description: "Review graduation plans across students.",
      aliases: ["grad plans", "degree plans"],
    },
    {
      label: "Advisors",
      to: "/coordinator/advisors",
      description: "View advisors and manage student-advisor assignments.",
      aliases: ["advisor list", "assignments"],
    },
    {
      label: "Finance",
      to: "/coordinator/finance",
      description: "View financial records and fee statuses.",
      aliases: ["financials", "fees"],
    },
    {
      label: "Notifications",
      to: "/notifications",
      description: "View coordinator notifications and alerts.",
      aliases: ["alerts", "inbox"],
    },
    {
      label: "Profile",
      to: "/profile",
      description: "Account profile and settings.",
      aliases: ["account", "settings"],
    },
  ],
  [Role.ADMINISTRATOR]: [
    {
      label: "Dashboard",
      to: "/admin",
      description: "Administrator overview, system stats, and management links.",
      aliases: ["home", "admin dashboard", "overview"],
    },
    {
      label: "Students",
      to: "/admin/students",
      description: "Manage student accounts, statuses (activate/deactivate), and probation.",
      aliases: ["users", "student accounts", "deactivate", "activate"],
    },
    {
      label: "Academic Terms",
      to: "/admin/terms",
      description: "Create, update, and activate academic terms.",
      aliases: ["terms", "semesters"],
    },
    {
      label: "Courses",
      to: "/admin/courses",
      description: "Create and edit master course catalog definitions.",
      aliases: ["course catalog", "manage courses"],
    },
    {
      label: "Course Offerings",
      to: "/admin/offerings",
      description: "Create and manage semester course offerings and sections.",
      aliases: ["offerings", "new offering", "sections"],
    },
    {
      label: "Schedules",
      to: "/admin/schedules",
      description: "Manage and review academic schedules.",
      aliases: ["timetables", "admin schedules"],
    },
    {
      label: "Finance",
      to: "/admin/finance",
      description: "Manage tuition fees, invoices, and financial records.",
      aliases: ["financials", "billing", "tuition"],
    },
    {
      label: "Notifications",
      to: "/notifications",
      description: "View administrator notifications and alerts.",
      aliases: ["alerts", "inbox"],
    },
    {
      label: "Profile",
      to: "/profile",
      description: "Account profile and settings.",
      aliases: ["account", "settings"],
    },
  ],
};

/**
 * Known Jadwal actions across roles (used so the AI knows an action exists even
 * when the current user's role is not permitted to perform it).
 */
const ROLE_CAPABILITIES_CATALOG = [
  {
    name: "set_student_account_status",
    description:
      "Activate or deactivate a student/user account in Jadwal.",
    roles: [Role.ADMINISTRATOR],
    danger: true,
    relatedPage: "/admin/students",
    intentPatterns: [
      /\b(disable|deactivate|suspend|ban|reactivate|activate)\b.*\b(account|user|student)\b/i,
      /\b(account|user|student)\b.*\b(disable|deactivate|suspend|ban|reactivate|activate)\b/i,
    ],
  },
  {
    name: "create_course_offering",
    description:
      "Create or edit a course offering for an academic term.",
    roles: [Role.ADMINISTRATOR],
    danger: false,
    relatedPage: "/admin/offerings",
    intentPatterns: [
      /\b(create|add|open|delete|remove|edit)\b.*\b(course\s*offering|offering)\b/i,
    ],
  },
  {
    name: "manage_academic_terms",
    description: "Create, edit, or activate an academic term/semester.",
    roles: [Role.ADMINISTRATOR],
    danger: true,
    relatedPage: "/admin/terms",
    intentPatterns: [
      /\b(create|add|activate|close|delete)\b.*\b(academic\s*term|term|semester)\b/i,
    ],
  },
  {
    name: "manage_courses",
    description: "Create, update, or delete courses in the catalog.",
    roles: [Role.ADMINISTRATOR],
    danger: true,
    relatedPage: "/admin/courses",
    intentPatterns: [
      /\b(create|add|delete|remove)\b.*\b(course)\b(?!\s*(offering|removal|drop))/i,
    ],
  },
  {
    name: "approve_extra_hours",
    description: "Approve or reject student extra credit hour requests.",
    roles: [Role.COORDINATOR],
    danger: false,
    relatedPage: "/coordinator/extra-hours",
    intentPatterns: [
      /\b(approve|reject|deny)\b.*\b(extra\s*hours|overload)\b/i,
    ],
  },
  {
    name: "review_course_removal",
    description: "Approve or reject student course removal/drop requests.",
    roles: [Role.COORDINATOR],
    danger: false,
    relatedPage: "/coordinator/removal-requests",
    intentPatterns: [
      /\b(approve|reject|deny)\b.*\b(course\s*removal|drop\s*request)\b/i,
    ],
  },
  {
    name: "manage_exit_exams",
    description: "Create or update exit exam records and eligibility.",
    roles: [Role.COORDINATOR],
    danger: false,
    relatedPage: "/coordinator/exit-exams",
    intentPatterns: [
      /\b(create|edit|update|schedule|approve)\b.*\b(exit\s*exam)\b/i,
    ],
  },
  {
    name: "review_slot_changes",
    description: "Approve or reject student tutorial/slot change requests.",
    roles: [Role.ADVISOR, Role.COORDINATOR],
    danger: false,
    relatedPage: "/advisor/slot-changes",
    intentPatterns: [
      /\b(approve|reject|deny)\b.*\b(slot\s*change|tutorial\s*switch)\b/i,
    ],
  },
  {
    name: "assign_advisors",
    description: "Assign or reassign academic advisors to students.",
    roles: [Role.COORDINATOR],
    danger: false,
    relatedPage: "/coordinator/advisors",
    intentPatterns: [
      /\b(assign|reassign|change)\b.*\b(advisor)\b/i,
    ],
  },
  {
    name: "manage_finance",
    description: "Create, update, or mark student financial invoices/payments.",
    roles: [Role.COORDINATOR, Role.ADMINISTRATOR],
    danger: true,
    relatedPage: "/admin/finance",
    intentPatterns: [
      /\b(waive|mark\s*paid|create\s*invoice|delete\s*invoice|adjust\s*fee)\b/i,
    ],
  },
];

const FILTERABLE_PAGES_METADATA = {
  "/student/courses": {
    filterKeys: ["q"],
  },
  "/advisor/students": {
    filterKeys: ["q", "advisor", "major", "reason", "status", "request"],
  },
  "/advisor/slot-changes": {
    filterKeys: ["q", "status", "course", "advisor", "from", "to"],
  },
  "/advisor/graduation-plans": {
    filterKeys: ["q"],
  },
  "/coordinator/students": {
    filterKeys: [
      "q",
      "onlyPendingWork",
      "studentType",
      "assignedAdvisor",
      "major",
      "currentSemester",
      "academicStanding",
      "workflowStatus",
      "blockingStep",
      "accountStatus",
    ],
  },
  "/coordinator/schedule-templates": {
    filterKeys: ["q", "major", "semester", "status"],
  },
  "/coordinator/schedule-history": {
    filterKeys: ["q", "action", "from", "to"],
  },
  "/coordinator/removal-requests": {
    filterKeys: ["q", "advisor", "status", "date"],
  },
  "/coordinator/exit-exams": {
    filterKeys: ["q", "status"],
  },
  "/coordinator/extra-hours": {
    filterKeys: ["studentId", "decision", "settlementOption", "settlementStatus"],
  },
  "/coordinator/slot-changes": {
    filterKeys: ["q", "status", "course", "advisor", "from", "to"],
  },
  "/coordinator/graduation-plans": {
    filterKeys: ["q", "status", "advisor", "submittedFrom", "submittedTo"],
  },
  "/admin/students": {
    filterKeys: [
      "q",
      "onlyPendingWork",
      "studentType",
      "assignedAdvisor",
      "major",
      "currentSemester",
      "academicStanding",
      "workflowStatus",
      "blockingStep",
      "accountStatus",
    ],
  },
  "/admin/terms": {
    filterKeys: ["q", "season", "status"],
  },
  "/admin/courses": {
    filterKeys: ["search", "major", "semester", "courseType", "season", "availability"],
  },
  "/admin/offerings": {
    filterKeys: ["term", "q"],
  },
};

/**
 * Returns the complete list of allowed navigation pages for a given role and studentType,
 * enriched with `filterKeys` for filterable pages.
 */
const getNavigationPagesForUser = (role, studentType) => {
  const basePages =
    role === Role.STUDENT
      ? [
          ...STUDENT_COMMON_PAGES,
          ...(studentType === StudentType.ADVISING
            ? STUDENT_ADVISING_PAGES
            : STUDENT_NORMAL_PAGES),
        ]
      : [...(NAV_PAGES_BY_ROLE[role] || [])];

  return basePages.map((page) => {
    const filterMeta = FILTERABLE_PAGES_METADATA[page.to];
    return filterMeta ? { ...page, filterKeys: filterMeta.filterKeys } : page;
  });
};

/**
 * Matches a natural-language navigation request ("go to schedule", "open campus map", etc.)
 * against the user's allowed navigation pages.
 */
const matchNavigationIntent = (message, role, studentType) => {
  const q = String(message || "").trim().toLowerCase();
  if (!q) return null;

  // Distinguish "how to X" / "where can I X" questions from explicit "go to / open / navigate to" commands
  if (/^\s*(how\s+(do|can|to)|what\s+is|explain|tell\s+me\s+how)\b/i.test(q)) {
    return null;
  }

  // Do not hijack filter/search/subset requests as bare page navigation
  if (
    /\b(filter|only\s+show|semester\s+\d+|major|probation|pending|status|search(\s+for)?|where|whose|with)\b/i.test(
      q,
    )
  ) {
    return null;
  }

  const hasNavVerb =
    /\b(go\s+to|open|navigate(\s+to)?|take\s+me(\s+to)?|show(\s+me)?|visit|jump\s+to|switch\s+to)\b/i.test(
      q,
    );
  if (!hasNavVerb) return null;

  const pages = getNavigationPagesForUser(role, studentType);
  // Sort by longest match first so "course offerings" matches before "courses"
  let bestMatch = null;
  let bestScore = 0;

  for (const page of pages) {
    const candidates = [page.label.toLowerCase(), ...(page.aliases || [])];
    for (const candidate of candidates) {
      if (q.includes(candidate) && candidate.length > bestScore) {
        bestMatch = page;
        bestScore = candidate.length;
      }
    }
  }

  return bestMatch;
};

/**
 * Formats a list of roles into a human-readable phrase such as "Administrators" or
 * "Advisors or Coordinators".
 */
const formatRoleList = (roles = []) => {
  const labels = roles.map((r) => ROLE_DISPLAY_LABELS[r] || r);
  if (labels.length === 0) return "authorized staff";
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} or ${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")}, or ${labels[labels.length - 1]}`;
};

module.exports = {
  ROLE_DISPLAY_LABELS,
  ROLE_CAPABILITIES_CATALOG,
  getNavigationPagesForUser,
  matchNavigationIntent,
  formatRoleList,
};
