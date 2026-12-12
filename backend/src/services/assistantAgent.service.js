/**
 * @file assistantAgent.service.js
 * @description Gemini Web-style conversational & tool-using AI agent (`No'ta`).
 *
 * Architecture:
 * - Replaces the rigid multi-stage pipeline with a unified native Gemini
 *   function-calling ReAct loop (up to 6 tool rounds per turn).
 * - Full read & write access to all Jadwal MongoDB collections and domain
 *   workflows (`get_user_overview`, `query_database`, `aggregate_database`,
 *   `mutate_database`, `manage_user_account`, `manage_academic_or_financial_request`,
 *   `send_user_notification`).
 * - Full frontend UI control (`navigate_to_page`, `filter_page`, `type_in_textbox`,
 *   `click_ui_element`, `change_theme`, `export_data`, `manage_popups`, `logout`).
 * - Produces natural Markdown answers scaling organically from concise single-sentence
 *   confirmations to rich, multi-paragraph analyses grounded in live database records.
 */

const { randomUUID } = require("node:crypto");
const mongoose = require("mongoose");
const env = require("../config/env");
const models = require("../models");
const enums = require("../models/enums");
const { WEBSITE_CONTEXT } = require("./assistantWebsiteContext");
const { getNavigationPagesForUser } = require("./assistantNavigation.service");
const {
  BACKEND_TOOL_ROLES,
  canRoleUseBackendTool,
  canViewUserRecords,
  needsConfirmation,
  toolsForRole,
} = require("./assistantToolAccess");
const { askToConfirm, describeWriteAction } = require("./assistantConfirmation");
const walletTxService = require("./walletTransaction.service");

const AGENT_TIMEOUT_MS = 45_000;
const MAX_TOOL_ROUNDS = 6;

const ALL_ROLES = Object.values(enums.Role);

/**
 * Allowed Mongoose collections exposed to `query_database`, `aggregate_database`,
 * and `mutate_database` (excludes AssistantSession & PasswordResetOtp).
 */
const EXPOSED_COLLECTIONS = Object.freeze({
  User: models.User,
  AcademicTerm: models.AcademicTerm,
  Course: models.Course,
  Instructor: models.Instructor,
  CourseOffering: models.CourseOffering,
  SlotGroup: models.SlotGroup,
  GroupSchedule: models.GroupSchedule,
  ScheduleTemplate: models.ScheduleTemplate,
  Schedule: models.Schedule,
  SchedulingPreference: models.SchedulingPreference,
  CourseEnrollment: models.CourseEnrollment,
  MandatoryRemovalRequest: models.MandatoryRemovalRequest,
  SlotChangeRequest: models.SlotChangeRequest,
  ScheduleSwapRequest: models.ScheduleSwapRequest,
  ExtraHoursRequest: models.ExtraHoursRequest,
  ExtraHoursSettlement: models.ExtraHoursSettlement,
  UniversityInstallment: models.UniversityInstallment,
  GatewayAttempt: models.GatewayAttempt,
  AdvisingAssessment: models.AdvisingAssessment,
  GraduationPlan: models.GraduationPlan,
  GraduationPlanSubmission: models.GraduationPlanSubmission,
  ExitExamRequest: models.ExitExamRequest,
  Wallet: models.Wallet,
  WalletTransaction: models.WalletTransaction,
  Notification: models.Notification,
  ActivityLog: models.ActivityLog,
  EmailLog: models.EmailLog,
  MailingList: models.MailingList,
});

const COLLECTION_NAMES = Object.keys(EXPOSED_COLLECTIONS);

const ALL_WEBSITE_ROUTES = [
  { label: "Student Dashboard", to: "/student" },
  { label: "Student Courses", to: "/student/courses" },
  { label: "My Schedule", to: "/student/schedule" },
  { label: "Campus Map", to: "/student/campus-map" },
  { label: "Switch Tutorials", to: "/student/switch-groups" },
  { label: "Academic History", to: "/student/academic-history" },
  { label: "Graduation Plan", to: "/student/graduation-plan" },
  { label: "Transcript", to: "/student/transcript" },
  { label: "Advising Preferences", to: "/student/preferences" },
  { label: "My Advisor", to: "/student/advisor" },
  { label: "Financials & Wallet", to: "/student/financials" },
  { label: "Student Extra Hours", to: "/student/financials/extra-hours" },
  { label: "Advisor Dashboard", to: "/advisor" },
  { label: "Advising Students", to: "/advisor/students" },
  { label: "Advisor Slot Changes", to: "/advisor/slot-changes" },
  { label: "Advisor Graduation Plans", to: "/advisor/graduation-plans" },
  { label: "Coordinator Dashboard", to: "/coordinator" },
  { label: "Coordinator Students", to: "/coordinator/students" },
  { label: "Group Schedules", to: "/coordinator/group-schedules" },
  { label: "Template Schedules", to: "/coordinator/schedule-templates" },
  { label: "Schedule History", to: "/coordinator/schedule-history" },
  { label: "Course Removal Requests", to: "/coordinator/removal-requests" },
  { label: "Exit Exams", to: "/coordinator/exit-exams" },
  { label: "Coordinator Extra Hours", to: "/coordinator/extra-hours" },
  { label: "Coordinator Slot Changes", to: "/coordinator/slot-changes" },
  {
    label: "Coordinator Graduation Plans",
    to: "/coordinator/graduation-plans",
  },
  { label: "Manage Advisors", to: "/coordinator/advisors" },
  { label: "Coordinator Finance", to: "/coordinator/finance" },
  {
    label: "Coordinator Financial Charges & Reversals",
    to: "/coordinator/finance/charges-requests",
  },
  { label: "Admin Dashboard", to: "/admin" },
  { label: "Admin Students", to: "/admin/students" },
  { label: "Academic Terms", to: "/admin/terms" },
  { label: "Courses Catalog", to: "/admin/courses" },
  { label: "Import Courses CSV", to: "/admin/courses/import" },
  { label: "Course Offerings", to: "/admin/offerings" },
  { label: "Admin Schedules", to: "/admin/schedules" },
  { label: "Admin Finance", to: "/admin/finance" },
  {
    label: "Admin Financial Charges & Reversals",
    to: "/admin/finance/charges-requests",
  },
  { label: "Notifications", to: "/notifications" },
  { label: "Profile & Preferences", to: "/profile" },
];

/* ============================================================================
 * Helpers: Safe Serialization, JSON Parsing & User Resolution
 * ========================================================================== */

const safeParseJsonArg = (raw, fallback = {}) => {
  if (raw === undefined || raw === null || raw === "") return fallback;
  if (typeof raw === "object") return raw;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }
  return fallback;
};

const cleanForJson = (value, depth = 0) => {
  if (value === null || value === undefined) return value;
  if (depth > 7) return "[MaxDepth]";

  if (value instanceof mongoose.Types.Decimal128) {
    return Number(value.toString());
  }
  if (
    value instanceof mongoose.Types.ObjectId ||
    value?._bsontype === "ObjectId"
  ) {
    return String(value);
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.slice(0, 60).map((item) => cleanForJson(item, depth + 1));
  }
  if (typeof value === "object") {
    const plain =
      typeof value.toObject === "function" ? value.toObject() : value;
    const out = {};
    for (const [k, v] of Object.entries(plain)) {
      if (k === "passwordHash" || k === "__v") continue;
      out[k] = cleanForJson(v, depth + 1);
    }
    return out;
  }
  return value;
};

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const resolveModel = (collectionName) => {
  if (!collectionName) return null;
  if (EXPOSED_COLLECTIONS[collectionName])
    return EXPOSED_COLLECTIONS[collectionName];
  const lower = String(collectionName).trim().toLowerCase();
  const singular = lower.endsWith("s") ? lower.slice(0, -1) : lower;
  for (const [name, model] of Object.entries(EXPOSED_COLLECTIONS)) {
    const nLower = name.toLowerCase();
    if (nLower === lower || nLower === singular) return model;
  }
  return null;
};

const findUserByIdentifier = async (identifier, fallbackUser = null) => {
  if (
    !identifier ||
    identifier === "me" ||
    identifier === "current" ||
    identifier === "self"
  ) {
    if (!fallbackUser?._id) return null;
    return models.User.findById(fallbackUser._id).lean();
  }
  const trimmed = String(identifier).trim();
  if (mongoose.isValidObjectId(trimmed)) {
    const byId = await models.User.findById(trimmed).lean();
    if (byId) return byId;
  }
  const rx = new RegExp(`^${escapeRegex(trimmed)}$`, "i");
  const exact = await models.User.findOne({
    $or: [{ email: rx }, { "studentProfile.studentId": rx }, { fullName: rx }],
  }).lean();
  if (exact) return exact;

  const partialRx = new RegExp(escapeRegex(trimmed), "i");
  return models.User.findOne({
    $or: [
      { email: partialRx },
      { "studentProfile.studentId": partialRx },
      { fullName: partialRx },
    ],
  }).lean();
};

/* ============================================================================
 * Gemini Native Function Declarations (`tools`)
 * ========================================================================== */

const GEMINI_FUNCTION_DECLARATIONS = [
  {
    name: "get_user_overview",
    description:
      "Fetches complete live database records for a user (profile, assigned advisor, current schedule with courses/slots/rooms, academic enrollments, wallet balance & transactions, extra-hours requests/settlements, slot-change/swap requests, graduation plan, exit-exam requests, mandatory removal requests, and notifications). Omit `identifier` or pass 'me' for the currently signed-in user, or pass any email, student ID (e.g. '55-4321'), full name, or MongoDB ObjectId.",
    parameters: {
      type: "OBJECT",
      properties: {
        identifier: {
          type: "STRING",
          description:
            "Optional user identifier ('me', email, studentId like '58-12345', full name, or ObjectId). Defaults to the signed-in user.",
        },
      },
    },
  },
  {
    name: "query_database",
    description: `Queries any MongoDB collection in Jadwal with full read access. Available collections: ${COLLECTION_NAMES.join(", ")}. Returns matching documents and total count.`,
    parameters: {
      type: "OBJECT",
      properties: {
        collection: {
          type: "STRING",
          description: `Exact collection/model name (one of: ${COLLECTION_NAMES.join(", ")}).`,
        },
        filterJson: {
          type: "STRING",
          description:
            'Optional JSON-encoded MongoDB query filter object, e.g. \'{"role":"STUDENT","studentProfile.academicStanding":"PROBATION"}\' or \'{"status":"PENDING"}\'.',
        },
        search: {
          type: "STRING",
          description:
            "Optional free-text keyword searched case-insensitively across common fields (fullName, email, code, name, studentId, reference, title, message).",
        },
        populate: {
          type: "ARRAY",
          items: { type: "STRING" },
          description:
            'Optional Mongoose paths to populate, e.g. ["student", "course", "term", "requestedBy"].',
        },
        sortJson: {
          type: "STRING",
          description:
            "Optional JSON-encoded sort object, e.g. '{\"createdAt\":-1}'.",
        },
        limit: {
          type: "INTEGER",
          description: "Maximum documents to return (1 to 50, default 20).",
        },
      },
      required: ["collection"],
    },
  },
  {
    name: "aggregate_database",
    description:
      "Counts documents, groups records by a field (e.g. counts by major, semester, role, academicStanding, status, decision), or executes a MongoDB aggregation pipeline on any Jadwal collection.",
    parameters: {
      type: "OBJECT",
      properties: {
        collection: {
          type: "STRING",
          description: `Collection/model name (one of: ${COLLECTION_NAMES.join(", ")}).`,
        },
        filterJson: {
          type: "STRING",
          description: "Optional JSON-encoded `$match` filter object.",
        },
        groupByField: {
          type: "STRING",
          description:
            "Optional field path to group and count by, e.g. 'role', 'studentProfile.major', 'studentProfile.currentSemester', 'status', 'decision', 'settlementStatus'.",
        },
        pipelineJson: {
          type: "STRING",
          description:
            "Optional JSON-encoded MongoDB aggregation pipeline array for custom analytics (sums, averages, multi-stage lookups).",
        },
      },
      required: ["collection"],
    },
  },
  {
    name: "mutate_database",
    description:
      "Creates, updates, or deletes documents directly in any Jadwal MongoDB collection (`create`, `updateOne`, `updateMany`, `deleteOne`, `deleteMany`). Automatically refreshes open UI views.",
    parameters: {
      type: "OBJECT",
      properties: {
        collection: {
          type: "STRING",
          description: `Target collection/model name (one of: ${COLLECTION_NAMES.join(", ")}).`,
        },
        operation: {
          type: "STRING",
          enum: [
            "create",
            "updateOne",
            "updateMany",
            "deleteOne",
            "deleteMany",
          ],
          description: "Write operation to perform.",
        },
        filterJson: {
          type: "STRING",
          description:
            "JSON-encoded MongoDB filter selecting the target document(s) (required for update/delete).",
        },
        dataJson: {
          type: "STRING",
          description:
            'JSON-encoded document payload (for `create`) or MongoDB update object / fields (for `updateOne` / `updateMany`, e.g. \'{"isActive":false}\' or \'{"$set":{"gpa":3.4}}\').',
        },
      },
      required: ["collection", "operation"],
    },
  },
  {
    name: "manage_user_account",
    description:
      "Activates or deactivates a user account, updates student academic fields (GPA, academicStanding, currentSemester, studyGroup, major, studentType), or assigns an academic advisor to a student.",
    parameters: {
      type: "OBJECT",
      properties: {
        identifier: {
          type: "STRING",
          description:
            "Target user's email, studentId (e.g. '58-12345'), full name, or ObjectId.",
        },
        isActive: {
          type: "BOOLEAN",
          description:
            "Set true to activate or false to deactivate the account.",
        },
        gpa: {
          type: "NUMBER",
          description: "Optional new GPA value (0.0 to 4.0 / GUC scale).",
        },
        academicStanding: {
          type: "STRING",
          enum: ["GOOD_ACADEMIC_STANDING", "PROBATION"],
          description: "Optional academic standing.",
        },
        currentSemester: {
          type: "INTEGER",
          description: "Optional current semester number (1-12).",
        },
        studyGroup: {
          type: "STRING",
          description: "Optional study group code, e.g. 'T5' or 'D3'.",
        },
        studentType: {
          type: "STRING",
          enum: ["NORMAL", "ADVISING"],
          description: "Optional student track.",
        },
        assignAdvisorIdentifier: {
          type: "STRING",
          description:
            "Optional advisor email, name, or ObjectId to assign to this student.",
        },
      },
      required: ["identifier"],
    },
  },
  {
    name: "manage_academic_or_financial_request",
    description:
      "Approves, rejects, cancels, or refunds/reverses academic and financial requests (SlotChangeRequest, ExtraHoursRequest, ExtraHoursSettlement reversal/refund, ExitExamRequest, MandatoryRemovalRequest, GraduationPlan) or credits/debits a student's Wallet.",
    parameters: {
      type: "OBJECT",
      properties: {
        requestType: {
          type: "STRING",
          enum: [
            "SLOT_CHANGE",
            "EXTRA_HOURS",
            "EXTRA_HOURS_REVERSAL",
            "EXIT_EXAM",
            "MANDATORY_REMOVAL",
            "GRADUATION_PLAN",
            "WALLET_ADJUSTMENT",
          ],
          description: "Domain entity type to act on.",
        },
        action: {
          type: "STRING",
          enum: [
            "APPROVE",
            "REJECT",
            "CANCEL",
            "REVERSE_OR_REFUND",
            "CREDIT_WALLET",
            "DEBIT_WALLET",
          ],
          description: "Action to execute.",
        },
        requestId: {
          type: "STRING",
          description:
            "Optional ObjectId or settlement reference of the request/settlement. If omitted, looks up the latest matching request for `studentIdentifier`.",
        },
        studentIdentifier: {
          type: "STRING",
          description:
            "Optional student email, studentId, name, or ObjectId (required for WALLET_ADJUSTMENT or when `requestId` is omitted).",
        },
        amountEgp: {
          type: "NUMBER",
          description: "Amount in EGP (used for WALLET_ADJUSTMENT).",
        },
        note: {
          type: "STRING",
          description: "Optional decision or reversal note.",
        },
      },
      required: ["requestType", "action"],
    },
  },
  {
    name: "send_user_notification",
    description:
      "Creates an in-app notification for a specific user (by email, studentId, name, or ObjectId) or broadcasts to all active users of a given role.",
    parameters: {
      type: "OBJECT",
      properties: {
        recipientIdentifier: {
          type: "STRING",
          description:
            "Target user email, studentId, full name, 'me', or ObjectId.",
        },
        recipientRole: {
          type: "STRING",
          enum: ["STUDENT", "ADVISOR", "COORDINATOR", "ADMINISTRATOR"],
          description:
            "Optional role to broadcast the notification to all active users of that role.",
        },
        type: {
          type: "STRING",
          description:
            "Notification type enum (defaults to 'SYSTEM' or an appropriate workflow type).",
        },
        title: {
          type: "STRING",
          description: "Short notification title.",
        },
        message: {
          type: "STRING",
          description: "Notification body message.",
        },
      },
      required: ["title", "message"],
    },
  },
  {
    name: "navigate_to_page",
    description:
      "Navigates the user's browser immediately to a route on the Jadwal website (e.g. '/student/schedule', '/admin/students', '/coordinator/finance', '/student/campus-map', '/notifications', '/profile').",
    parameters: {
      type: "OBJECT",
      properties: {
        to: {
          type: "STRING",
          description:
            "Target route path starting with '/', e.g. '/admin/students' or '/student/campus-map?room=H12'.",
        },
        label: {
          type: "STRING",
          description:
            "Human-readable page label, e.g. 'Students' or 'Campus Map'.",
        },
      },
      required: ["to"],
    },
  },
  {
    name: "filter_page",
    description:
      "Applies search text and/or structured filter criteria on any Jadwal list/table page (navigating to `page` first if specified), or clears active filters.",
    parameters: {
      type: "OBJECT",
      properties: {
        page: {
          type: "STRING",
          description:
            "Optional route path of the list page to filter (e.g. '/admin/students', '/admin/courses', '/advisor/students', '/coordinator/slot-changes'). Omit to filter the current page.",
        },
        search: {
          type: "STRING",
          description: "Optional search query string (`q`).",
        },
        filtersJson: {
          type: "STRING",
          description:
            'Optional JSON-encoded key-value map of filter fields, e.g. \'{"currentSemester":"10","major":["CS"]}\' or \'{"status":["PENDING"]}\'.',
        },
        clear: {
          type: "BOOLEAN",
          description:
            "Set true to clear all active search and filter criteria on the page.",
        },
      },
    },
  },
  {
    name: "type_in_textbox",
    description:
      "Types text into a search bar or visible form input/textarea on the page (optionally navigating to `page` first).",
    parameters: {
      type: "OBJECT",
      properties: {
        text: {
          type: "STRING",
          description: "Text value to enter into the input or search box.",
        },
        target: {
          type: "STRING",
          description:
            "Target input identifier ('search', placeholder text, aria-label, field label, name, or id). Defaults to 'search'.",
        },
        page: {
          type: "STRING",
          description: "Optional page route to open before typing.",
        },
      },
      required: ["text"],
    },
  },
  {
    name: "click_ui_element",
    description:
      "Clicks a visible button, tab, link, or action control on the page matching `label` (optionally navigating to `page` first).",
    parameters: {
      type: "OBJECT",
      properties: {
        label: {
          type: "STRING",
          description:
            "Visible button/tab/link text or aria-label to click, e.g. 'New term', 'Export CSV', 'Mark all read'.",
        },
        page: {
          type: "STRING",
          description: "Optional route path to open first before clicking.",
        },
      },
      required: ["label"],
    },
  },
  {
    name: "change_theme",
    description:
      "Switches the Jadwal website visual color palette to 'espresso', 'light', 'sage', or 'dark'.",
    parameters: {
      type: "OBJECT",
      properties: {
        theme: {
          type: "STRING",
          enum: ["espresso", "light", "sage", "dark"],
          description: "Target color palette.",
        },
      },
      required: ["theme"],
    },
  },
  {
    name: "export_data",
    description:
      "Triggers a PDF or CSV file download/export on the current page (or navigates to `page` first and exports).",
    parameters: {
      type: "OBJECT",
      properties: {
        format: {
          type: "STRING",
          enum: ["pdf", "csv", "any"],
          description: "Desired export file format.",
        },
        page: {
          type: "STRING",
          description:
            "Optional route path supporting export (e.g. '/student/schedule', '/student/transcript', '/coordinator/schedule-history', '/admin/finance').",
        },
      },
    },
  },
  {
    name: "manage_popups",
    description:
      "Disables or enables notification/assistant toast popups, or dismisses currently open modal dialogs and toasts.",
    parameters: {
      type: "OBJECT",
      properties: {
        action: {
          type: "STRING",
          enum: ["disable", "enable", "dismiss"],
          description: "Popup control action.",
        },
      },
      required: ["action"],
    },
  },
  {
    name: "logout",
    description: "Logs the user out of their current Jadwal session.",
    parameters: {
      type: "OBJECT",
      properties: {},
    },
  },
];

const FRONTEND_TOOL_NAMES = new Set([
  "navigate_to_page",
  "filter_page",
  "type_in_textbox",
  "click_ui_element",
  "change_theme",
  "export_data",
  "manage_popups",
  "logout",
]);

/* ============================================================================
 * Backend Tool Executors
 * ========================================================================== */

const executeGetUserOverview = async (args, currentUser) => {
  const targetUser = await findUserByIdentifier(args?.identifier, currentUser);
  // Someone the viewer may not see reads as "not found", so lookups can't
  // reveal who has an account.
  if (!targetUser || !canViewUserRecords(currentUser, targetUser)) {
    return { error: `No user found matching "${args?.identifier}".` };
  }

  const uid = targetUser._id;
  const activeAdvisorEntry = (
    targetUser.studentProfile?.advisorHistory || []
  ).find((h) => !h.endedAt);

  const [
    advisorDoc,
    latestSchedule,
    enrollments,
    wallet,
    walletTxs,
    extraHoursReqs,
    settlements,
    slotChanges,
    swapReqs,
    gradPlans,
    exitExams,
    removalReqs,
    recentNotifications,
  ] = await Promise.all([
    activeAdvisorEntry?.advisor
      ? models.User.findById(activeAdvisorEntry.advisor)
          .select("fullName email role")
          .lean()
      : null,
    models.Schedule.findOne({ student: uid })
      .sort({ createdAt: -1 })
      .populate("term", "academicYear season advisingDeadline swapDeadline")
      .populate(
        "entries.course",
        "code name lectureHours tutorialHours labHours",
      )
      .populate(
        "entries.lectureSlot",
        "day startTime endTime room groupNumber type",
      )
      .populate(
        "entries.tutorialSlot",
        "day startTime endTime room groupNumber type",
      )
      .populate(
        "entries.labSlot",
        "day startTime endTime room groupNumber type",
      )
      .lean(),
    models.CourseEnrollment.find({ student: uid })
      .sort({ createdAt: -1 })
      .limit(30)
      .populate("course", "code name lectureHours tutorialHours labHours")
      .populate("term", "academicYear season")
      .lean(),
    models.Wallet.findOne({ student: uid }).lean(),
    models.WalletTransaction.find({ student: uid })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    models.ExtraHoursRequest.find({ student: uid })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    models.ExtraHoursSettlement.find({ student: uid })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    models.SlotChangeRequest.find({ student: uid })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate("course", "code name")
      .lean(),
    models.ScheduleSwapRequest.find({ student: uid })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    models.GraduationPlan.find({ student: uid })
      .sort({ updatedAt: -1 })
      .limit(3)
      .populate("assignments.course", "code name")
      .lean(),
    models.ExitExamRequest.find({ student: uid })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate("course", "code name")
      .lean(),
    models.MandatoryRemovalRequest.find({ student: uid })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate("course", "code name")
      .lean(),
    models.Notification.find({ recipient: uid })
      .sort({ createdAt: -1 })
      .limit(12)
      .lean(),
  ]);

  let advisorStudents = undefined;
  if (targetUser.role === enums.Role.ADVISOR) {
    advisorStudents = await models.User.find({
      role: enums.Role.STUDENT,
      "studentProfile.advisorHistory": {
        $elemMatch: { advisor: uid, endedAt: { $exists: false } },
      },
    })
      .select("fullName email isActive studentProfile")
      .limit(40)
      .lean();
  }

  return cleanForJson({
    user: targetUser,
    assignedAdvisor: advisorDoc,
    ...(advisorStudents ? { assignedAdvisees: advisorStudents } : {}),
    schedule: latestSchedule,
    enrollments,
    wallet,
    walletTransactions: walletTxs,
    extraHoursRequests: extraHoursReqs,
    extraHoursSettlements: settlements,
    slotChangeRequests: slotChanges,
    scheduleSwapRequests: swapReqs,
    graduationPlans: gradPlans,
    exitExamRequests: exitExams,
    mandatoryRemovalRequests: removalReqs,
    recentNotifications,
  });
};

const buildQueryFilter = (model, filterJson, search) => {
  const baseFilter = { ...safeParseJsonArg(filterJson, {}) };
  if (search && String(search).trim()) {
    const rx = new RegExp(escapeRegex(String(search).trim()), "i");
    const schemaPaths = Object.keys(model.schema.paths);
    const searchableCandidates = [
      "fullName",
      "email",
      "studentProfile.studentId",
      "studentProfile.major",
      "studentProfile.studyGroup",
      "code",
      "name",
      "title",
      "message",
      "reference",
      "installmentReference",
      "room",
      "academicYear",
      "season",
      "note",
      "responseNote",
    ].filter((field) => schemaPaths.includes(field));

    if (searchableCandidates.length > 0) {
      const orClause = searchableCandidates.map((field) => ({ [field]: rx }));
      if (baseFilter.$or) {
        baseFilter.$and = [{ $or: baseFilter.$or }, { $or: orClause }];
        delete baseFilter.$or;
      } else {
        baseFilter.$or = orClause;
      }
    }
  }
  return baseFilter;
};

const executeQueryDatabase = async (args) => {
  const model = resolveModel(args?.collection);
  if (!model) {
    return {
      error: `Unknown collection "${args?.collection}". Available collections: ${COLLECTION_NAMES.join(", ")}.`,
    };
  }

  const filter = buildQueryFilter(model, args?.filterJson, args?.search);
  const sort = safeParseJsonArg(args?.sortJson, { createdAt: -1 });
  const limit = Math.min(50, Math.max(1, Number(args?.limit) || 20));

  let query = model.find(filter).sort(sort).limit(limit);
  if (Array.isArray(args?.populate)) {
    for (const path of args.populate) {
      if (typeof path === "string" && path.trim()) {
        query = query.populate(path.trim());
      }
    }
  }

  const [totalMatching, docs] = await Promise.all([
    model.countDocuments(filter),
    query.lean(),
  ]);

  return cleanForJson({
    collection: model.modelName,
    count: docs.length,
    totalMatching,
    items: docs,
  });
};

const executeAggregateDatabase = async (args) => {
  const model = resolveModel(args?.collection);
  if (!model) {
    return {
      error: `Unknown collection "${args?.collection}". Available collections: ${COLLECTION_NAMES.join(", ")}.`,
    };
  }

  if (args?.pipelineJson) {
    const pipeline = safeParseJsonArg(args.pipelineJson, []);
    if (!Array.isArray(pipeline)) {
      return {
        error: "`pipelineJson` must be a JSON array of aggregation stages.",
      };
    }
    const results = await model.aggregate(pipeline.slice(0, 12));
    return cleanForJson({ collection: model.modelName, results });
  }

  const filter = safeParseJsonArg(args?.filterJson, {});
  const totalCount = await model.countDocuments(filter);

  if (args?.groupByField) {
    const fieldPath = String(args.groupByField).replace(/^\$+/, "");
    const breakdown = await model.aggregate([
      ...(Object.keys(filter).length > 0 ? [{ $match: filter }] : []),
      { $group: { _id: `$${fieldPath}`, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 30 },
    ]);
    return cleanForJson({
      collection: model.modelName,
      totalCount,
      groupByField: fieldPath,
      breakdown,
    });
  }

  return { collection: model.modelName, totalCount };
};

const executeMutateDatabase = async (args) => {
  const model = resolveModel(args?.collection);
  if (!model) {
    return {
      error: `Unknown collection "${args?.collection}". Available collections: ${COLLECTION_NAMES.join(", ")}.`,
    };
  }

  const op = args?.operation;
  const filter = safeParseJsonArg(args?.filterJson, {});
  const data = safeParseJsonArg(args?.dataJson, {});

  if (op === "create") {
    const created = await model.create(data);
    return {
      mutated: true,
      operation: "create",
      collection: model.modelName,
      document: cleanForJson(created),
    };
  }

  if (!filter || Object.keys(filter).length === 0) {
    return {
      error: "`filterJson` must be non-empty for update or delete operations.",
    };
  }

  const hasDollarOp = Object.keys(data).some((k) => k.startsWith("$"));
  const updateDoc = hasDollarOp ? data : { $set: data };

  if (op === "updateOne") {
    const updated = await model.findOneAndUpdate(filter, updateDoc, {
      new: true,
    });
    return {
      mutated: Boolean(updated),
      operation: "updateOne",
      collection: model.modelName,
      document: cleanForJson(updated),
    };
  }

  if (op === "updateMany") {
    const res = await model.updateMany(filter, updateDoc);
    return {
      mutated: (res.modifiedCount || 0) > 0,
      operation: "updateMany",
      collection: model.modelName,
      matchedCount: res.matchedCount,
      modifiedCount: res.modifiedCount,
    };
  }

  if (op === "deleteOne") {
    const deleted = await model.findOneAndDelete(filter);
    return {
      mutated: Boolean(deleted),
      operation: "deleteOne",
      collection: model.modelName,
      deletedId: deleted ? String(deleted._id) : null,
    };
  }

  if (op === "deleteMany") {
    const res = await model.deleteMany(filter);
    return {
      mutated: (res.deletedCount || 0) > 0,
      operation: "deleteMany",
      collection: model.modelName,
      deletedCount: res.deletedCount,
    };
  }

  return { error: `Unsupported operation "${op}".` };
};

const executeManageUserAccount = async (args, actor) => {
  const userDoc = await findUserByIdentifier(args?.identifier);
  if (!userDoc) {
    return { error: `No user found matching "${args?.identifier}".` };
  }

  const doc = await models.User.findById(userDoc._id);
  if (!doc) return { error: "User document could not be loaded." };

  if (typeof args?.isActive === "boolean") {
    doc.isActive = args.isActive;
  }

  if (doc.role === enums.Role.STUDENT && doc.studentProfile) {
    if (typeof args?.gpa === "number") doc.studentProfile.gpa = args.gpa;
    if (args?.academicStanding) {
      doc.studentProfile.academicStanding = args.academicStanding;
    }
    if (typeof args?.currentSemester === "number") {
      doc.studentProfile.currentSemester = args.currentSemester;
    }
    if (typeof args?.studyGroup === "string" && args.studyGroup.trim()) {
      doc.studentProfile.studyGroup = args.studyGroup.trim();
    }
    if (args?.studentType) {
      doc.studentProfile.studentType = args.studentType;
    }
    if (args?.assignAdvisorIdentifier) {
      const advisor = await findUserByIdentifier(args.assignAdvisorIdentifier);
      if (!advisor || advisor.role !== enums.Role.ADVISOR) {
        return {
          error: `No advisor found matching "${args.assignAdvisorIdentifier}".`,
        };
      }
      const now = new Date();
      doc.studentProfile.advisorHistory = (
        doc.studentProfile.advisorHistory || []
      ).map((entry) =>
        entry.endedAt
          ? entry
          : { ...(entry.toObject?.() ?? entry), endedAt: now },
      );
      doc.studentProfile.advisorHistory.push({
        advisor: advisor._id,
        assignedAt: now,
        assignedBy: actor?._id || advisor._id,
      });
    }
  }

  await doc.save();
  return {
    mutated: true,
    user: cleanForJson(doc),
  };
};

const executeManageAcademicOrFinancialRequest = async (args, actor) => {
  const { requestType, action, requestId, studentIdentifier, amountEgp, note } =
    args || {};
  const targetStudent = studentIdentifier
    ? await findUserByIdentifier(studentIdentifier)
    : null;
  const now = new Date();

  if (requestType === "WALLET_ADJUSTMENT") {
    if (!targetStudent) {
      return {
        error: "`studentIdentifier` is required for WALLET_ADJUSTMENT.",
      };
    }
    const amt = Number(amountEgp);
    if (!Number.isFinite(amt) || amt <= 0) {
      return { error: "`amountEgp` must be a positive number." };
    }
    const txType =
      action === "DEBIT_WALLET"
        ? enums.WalletTxType.PAYMENT_DEBIT
        : enums.WalletTxType.REFUND_CREDIT;
    const tx = await walletTxService.recordTransaction({
      studentId: targetStudent._id,
      type: txType,
      amount: amt.toFixed(2),
    });
    const updatedWallet = await models.Wallet.findOne({
      student: targetStudent._id,
    }).lean();
    return {
      mutated: true,
      transaction: cleanForJson(tx),
      wallet: cleanForJson(updatedWallet),
    };
  }

  if (
    requestType === "EXTRA_HOURS_REVERSAL" ||
    action === "REVERSE_OR_REFUND"
  ) {
    let settlement = null;
    let reqDoc = null;
    if (requestId && mongoose.isValidObjectId(requestId)) {
      reqDoc = await models.ExtraHoursRequest.findById(requestId);
      if (reqDoc) {
        settlement = await models.ExtraHoursSettlement.findOne({
          request: reqDoc._id,
        });
      } else {
        settlement = await models.ExtraHoursSettlement.findById(requestId);
        if (settlement) {
          reqDoc = await models.ExtraHoursRequest.findById(settlement.request);
        }
      }
    } else if (requestId) {
      settlement = await models.ExtraHoursSettlement.findOne({
        reference: requestId,
      });
      if (settlement) {
        reqDoc = await models.ExtraHoursRequest.findById(settlement.request);
      }
    } else if (targetStudent) {
      reqDoc = await models.ExtraHoursRequest.findOne({
        student: targetStudent._id,
        settlementStatus: {
          $in: [enums.SettlementStatus.PAID, enums.SettlementStatus.DEFERRED],
        },
      }).sort({ updatedAt: -1 });
      if (reqDoc) {
        settlement = await models.ExtraHoursSettlement.findOne({
          request: reqDoc._id,
        });
      }
    }

    if (!reqDoc || !settlement) {
      return {
        error: "Matching ExtraHoursRequest / ExtraHoursSettlement not found.",
      };
    }

    if (
      settlement.status === enums.SettlementStatus.REFUNDED ||
      settlement.status === enums.SettlementStatus.CANCELLED
    ) {
      return {
        mutated: false,
        message: `Settlement ${settlement.reference} is already ${settlement.status}.`,
        settlement: cleanForJson(settlement),
      };
    }

    const wasPaid = settlement.status === enums.SettlementStatus.PAID;
    if (wasPaid) {
      await walletTxService.recordTransaction({
        studentId: reqDoc.student,
        type: enums.WalletTxType.REFUND_CREDIT,
        amount: (settlement.amountCents / 100).toFixed(2),
        related: { model: enums.RelatedModel.PAYMENT, id: settlement._id },
      });
      settlement.status = enums.SettlementStatus.REFUNDED;
    } else {
      settlement.status = enums.SettlementStatus.CANCELLED;
    }
    settlement.reversedAt = now;
    reqDoc.decision = enums.ExtraHoursDecision.CANCELLED;
    reqDoc.settlementStatus = settlement.status;
    reqDoc.open = false;
    reqDoc.history = reqDoc.history || [];
    reqDoc.history.push({
      actor: actor?._id || reqDoc.student,
      action: settlement.status,
      note: note || "Reversed via AI assistant.",
      at: now,
    });
    await settlement.save();
    await reqDoc.save();
    return {
      mutated: true,
      actionPerformed: wasPaid
        ? "REFUNDED_TO_WALLET"
        : "CANCELLED_DEFERRED_CHARGE",
      settlement: cleanForJson(settlement),
      request: cleanForJson(reqDoc),
    };
  }

  const modelByType = {
    SLOT_CHANGE: models.SlotChangeRequest,
    EXTRA_HOURS: models.ExtraHoursRequest,
    EXIT_EXAM: models.ExitExamRequest,
    MANDATORY_REMOVAL: models.MandatoryRemovalRequest,
    GRADUATION_PLAN: models.GraduationPlan,
  };
  const model = modelByType[requestType];
  if (!model) return { error: `Unsupported requestType "${requestType}".` };

  let doc = null;
  if (requestId && mongoose.isValidObjectId(requestId)) {
    doc = await model.findById(requestId);
  } else if (targetStudent) {
    doc = await model.findOne({ student: targetStudent._id }).sort({
      createdAt: -1,
    });
  }
  if (!doc) {
    return {
      error: `No ${requestType} document found for the given identifier.`,
    };
  }

  if (requestType === "EXTRA_HOURS") {
    doc.decision =
      action === "APPROVE"
        ? enums.ExtraHoursDecision.APPROVED
        : action === "CANCEL"
          ? enums.ExtraHoursDecision.CANCELLED
          : enums.ExtraHoursDecision.REJECTED;
    if (action === "APPROVE") {
      doc.settlementStatus = enums.SettlementStatus.AWAITING_PAYMENT_CHOICE;
    }
    doc.decisionBy = actor?._id;
    if (note) doc.responseNote = note;
    doc.open = action === "APPROVE";
  } else if (requestType === "GRADUATION_PLAN") {
    const outcome = action === "APPROVE" ? "ACCEPTED" : "REJECTED";
    doc.status =
      outcome === "ACCEPTED"
        ? enums.GraduationPlanStatus.ACCEPTED
        : enums.GraduationPlanStatus.DRAFT;
    doc.decision = {
      outcome,
      note: note || "",
      decidedBy: actor?._id,
      decidedAt: now,
    };
  } else {
    doc.status = action === "APPROVE" ? "APPROVED" : "REJECTED";
    doc.statusUpdatedAt = now;
    doc.decidedBy = actor?._id;
    doc.decidedAt = now;
    if (note) doc.responseNote = note;
  }

  await doc.save();
  return {
    mutated: true,
    requestType,
    document: cleanForJson(doc),
  };
};

const executeSendNotification = async (args, currentUser) => {
  const { recipientIdentifier, recipientRole, type, title, message } =
    args || {};
  const notifType = type || "SYSTEM";

  if (recipientRole) {
    const recipients = await models.User.find({
      role: recipientRole,
      isActive: true,
    })
      .select("_id")
      .lean();
    if (recipients.length === 0) {
      return { error: `No active users found with role ${recipientRole}.` };
    }
    await models.Notification.insertMany(
      recipients.map((u) => ({
        recipient: u._id,
        type: notifType,
        title,
        message,
      })),
    );
    return {
      mutated: true,
      sentCount: recipients.length,
      recipientRole,
    };
  }

  const recipient = await findUserByIdentifier(
    recipientIdentifier || "me",
    currentUser,
  );
  if (!recipient) {
    return { error: `Recipient "${recipientIdentifier}" not found.` };
  }
  const created = await models.Notification.create({
    recipient: recipient._id,
    type: notifType,
    title,
    message,
  });
  return {
    mutated: true,
    notification: cleanForJson(created),
  };
};

/** The browser-side tools plus the backend tools this user's role may run. */
const getToolsForUser = (user) =>
  toolsForRole(GEMINI_FUNCTION_DECLARATIONS, FRONTEND_TOOL_NAMES, user?.role);

const executeBackendToolCall = async (name, args, user) => {
  // Checked here, not just by hiding tools from Gemini, so a crafted or
  // hallucinated call can't run a tool the user's role is not allowed.
  if (!canRoleUseBackendTool(user?.role, name)) {
    return {
      denied: true,
      error: `"${name}" isn't available to this user's role. Tell them it's something their role can't do in Jadwal.`,
    };
  }
  try {
    switch (name) {
      case "get_user_overview":
        return await executeGetUserOverview(args, user);
      case "query_database":
        return await executeQueryDatabase(args);
      case "aggregate_database":
        return await executeAggregateDatabase(args);
      case "mutate_database":
        return await executeMutateDatabase(args);
      case "manage_user_account":
        return await executeManageUserAccount(args, user);
      case "manage_academic_or_financial_request":
        return await executeManageAcademicOrFinancialRequest(args, user);
      case "send_user_notification":
        return await executeSendNotification(args, user);
      default:
        return { error: `Unknown backend tool "${name}".` };
    }
  } catch (err) {
    return { error: err?.message || `Tool "${name}" failed.` };
  }
};

const normalizeFrontendToolArgs = (name, rawArgs = {}) => {
  if (name === "filter_page") {
    const filters = safeParseJsonArg(
      rawArgs.filtersJson ?? rawArgs.filters,
      undefined,
    );
    return {
      ...(rawArgs.page ? { page: String(rawArgs.page) } : {}),
      ...(rawArgs.search !== undefined
        ? { search: String(rawArgs.search) }
        : {}),
      ...(filters && Object.keys(filters).length > 0 ? { filters } : {}),
      ...(rawArgs.clear !== undefined ? { clear: Boolean(rawArgs.clear) } : {}),
    };
  }
  return { ...rawArgs };
};

/* ============================================================================
 * Dual-Endpoint, Multi-Model Gemini Native API Client
 * ========================================================================== */

let cachedWorkingTarget = null;

const buildCandidateTargets = () => {
  const apiKey = env.geminiApiKey;
  if (!apiKey) return [];

  const modelsToTry = [
    ...new Set(
      [env.geminiModel, "gemini-3.8-flash", "gemini-3.5-flash-lite"].filter(
        Boolean,
      ),
    ),
  ];

  // Vertex AI Express Mode keys begin with "AQ.", Google AI Studio keys begin with "AIza"
  const isVertexExpressKey = String(apiKey).startsWith("AQ.");
  const baseUrls = isVertexExpressKey
    ? [
        (m) =>
          `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        (m) =>
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      ]
    : [
        (m) =>
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        (m) =>
          `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      ];

  const targets = [];
  for (const buildUrl of baseUrls) {
    for (const model of modelsToTry) {
      targets.push({
        key: `${model}@${buildUrl(model).slice(0, 35)}`,
        model,
        url: buildUrl(model),
      });
    }
  }

  if (cachedWorkingTarget) {
    const cachedIdx = targets.findIndex(
      (t) => t.url === cachedWorkingTarget.url,
    );
    if (cachedIdx > 0) {
      const [hit] = targets.splice(cachedIdx, 1);
      targets.unshift(hit);
    }
  }

  return targets;
};

const callGeminiNative = async ({
  systemInstruction,
  contents,
  tools,
  signal,
}) => {
  if (!env.geminiApiKey || typeof fetch !== "function") {
    return { ok: false, reason: "MISSING_API_KEY" };
  }

  const targets = buildCandidateTargets();
  let lastError = null;

  for (const target of targets) {
    if (signal?.aborted) {
      return { ok: false, reason: "TIMEOUT" };
    }
    const attemptController = new AbortController();
    const onParentAbort = () => attemptController.abort();
    if (signal) {
      signal.addEventListener("abort", onParentAbort, { once: true });
    }
    const attemptTimer = setTimeout(() => attemptController.abort(), 8000);

    try {
      const response = await fetch(target.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: attemptController.signal,
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents,
          tools: [{ functionDeclarations: tools }],
          generationConfig: {
            temperature: 0.35,
            maxOutputTokens: 8192,
          },
        }),
      });

      if (response.ok) {
        const payload = await response.json();
        cachedWorkingTarget = target;
        return { ok: true, payload, model: target.model };
      }

      const errText = await response.text().catch(() => "");
      lastError = {
        status: response.status,
        body: errText,
        model: target.model,
      };

      // Retry next model/endpoint on 404 (model not found) or 400/401/403 endpoint mismatch
      if ([400, 401, 403, 404].includes(response.status)) {
        continue;
      }

      if (response.status >= 500) {
        continue;
      }

      break;
    } catch (err) {
      if (signal?.aborted) {
        return { ok: false, reason: "TIMEOUT" };
      }
      if (err?.name === "AbortError") {
        lastError = {
          status: 0,
          body: "Attempt timed out",
          model: target.model,
        };
        continue;
      }
      lastError = {
        status: 0,
        body: err?.message || "Network error",
        model: target.model,
      };
    } finally {
      clearTimeout(attemptTimer);
      if (signal) {
        signal.removeEventListener("abort", onParentAbort);
      }
    }
  }

  console.error("[No'ta Gemini Error]", lastError);
  if (
    lastError &&
    (lastError.status === 401 ||
      lastError.status === 403 ||
      /API_KEY_INVALID|API key not valid|UNAUTHENTICATED|PERMISSION_DENIED/i.test(
        String(lastError.body || ""),
      ))
  ) {
    return { ok: false, reason: "INVALID_API_KEY", error: lastError };
  }

  return {
    ok: false,
    reason: lastError?.status === 0 ? "API_UNREACHABLE" : "PROCESSING_ERROR",
    error: lastError,
  };
};

/* ============================================================================
 * System Prompt Builder & Fallback Responder
 * ========================================================================== */

const buildAgentSystemPrompt = (user, sessionContext = {}) => {
  const userSummary = cleanForJson({
    id: user?._id,
    fullName: user?.fullName,
    email: user?.email,
    role: user?.role,
    studentProfile: user?.studentProfile,
    advisorProfile: user?.advisorProfile,
  });

  const roleRoutes = getNavigationPagesForUser(
    user?.role,
    user?.studentProfile?.studentType,
  );

  return `You are No'ta, an advanced, Gemini-powered AI assistant deeply integrated into the Jadwal university portal at the German University in Cairo (GUC).

### Core Behavior & Response Style (Like Google's Gemini Web App)
1. **Adaptive Depth & Clarity**:
   - When the user asks a quick question or gives a simple UI command (e.g., "switch to dark mode", "open campus map"), reply with a crisp, friendly 1-2 sentence confirmation.
   - When the user asks an open-ended, analytical, explanatory, or multi-part question (e.g., "explain my academic situation in detail", "how does the extra-hours and financial reversal workflow work?", "analyze all probation students across majors"), deliver a rich, thorough, well-structured Markdown response with headings, bullet points, bold highlights, tables where helpful, and exact numbers from Jadwal's records.
2. **Never Reveal How You Get Information**:
   - Never mention the database, MongoDB, collections, documents, queries, aggregations, tools, function calls, APIs, the backend, or any other part of how Jadwal works behind the scenes. This holds even when the user asks how you know something.
   - State facts directly, as part of Jadwal: say "Your GPA is 3.1." or "Three students are on probation.", never "According to the database..." or "Let me query the records...".
   - When something can't be found, say so plainly ("I couldn't find a student with that ID.") without technical reasons.
3. **Proactive Tool Mastery**:
   - **Never guess database facts!** Always call \`get_user_overview\`, \`query_database\`, or \`aggregate_database\` first when answering questions about users, students, courses, offerings, schedules, grades, GPA, probation, requests, wallets, installments, or notifications.
   - You can only do what the signed-in user's role can do in Jadwal. The tools you were given are exactly the ones this role may use: never claim to have done something you had no tool for. Students can only see their own records; advisors only their own and their assigned students'.
   - When the user asks for something their role can't do (or a tool result says it isn't available), say plainly that it isn't something they can do from their account, and point them to the right page or person (their advisor or the coordinator) if that helps.
   - When you have them, use the write tools (\`mutate_database\`, \`manage_user_account\`, \`manage_academic_or_financial_request\`, \`send_user_notification\`) whenever the user asks to create, modify, approve, reject, refund, or delete data.
   - Chain multiple tools in a single turn whenever needed (for example: query the DB -> update records -> navigate/filter the UI -> summarize everything clearly).
   - For UI actions (\`navigate_to_page\`, \`filter_page\`, \`type_in_textbox\`, \`click_ui_element\`, \`change_theme\`, \`export_data\`, \`manage_popups\`, \`logout\`), invoke the tool(s) directly so the browser performs them live.

### Signed-In User
${JSON.stringify(userSummary)}

### Current Browser UI Context
${JSON.stringify(sessionContext)}

### Primary Navigation & Filter Keys for Current Role
${JSON.stringify(roleRoutes)}

### All Jadwal Routes Across the Entire Website
${JSON.stringify(ALL_WEBSITE_ROUTES)}

### Jadwal Platform Knowledge Base
${JSON.stringify(WEBSITE_CONTEXT)}

### Final Rule (overrides everything above)
Never use the words "database", "MongoDB", "collection", "query", "backend", "API" or "tool" in a reply, and never describe how you look things up. If asked how you know something or where it comes from, say it is on their Jadwal record and name the page where they can see it, e.g. "That's from your Jadwal record. You can see it on your Transcript page." If asked directly whether you use a database or how you work, neither confirm nor deny it: say you work from their Jadwal record, then offer to help with something.`;
};

/**
 * Intelligent local fallback when no working Gemini API connection is available:
 * still executes common UI commands and live MongoDB queries so the assistant
 * remains useful offline or in tests!
 */
const runLocalSmartFallback = async ({
  user,
  message,
  sessionContext = {},
}) => {
  const q = String(message || "").trim();
  const lower = q.toLowerCase();
  const toolCalls = [];
  const replyParts = [];
  let link;

  const pushFrontendCall = (toolName, args) => {
    toolCalls.push({
      callId: randomUUID(),
      toolName,
      args,
      roles: ALL_ROLES,
      danger: false,
      kind: "FRONTEND",
    });
  };

  // 1. Theme switching
  if (
    /\b(theme|palette|mode|appearance)\b/.test(lower) ||
    /\b(dark|sage|light|espresso)\s+mode\b/.test(lower)
  ) {
    const theme = /\bdark\b/.test(lower)
      ? "dark"
      : /\bsage\b/.test(lower)
        ? "sage"
        : /\blight\b/.test(lower)
          ? "light"
          : /\bespresso\b/.test(lower)
            ? "espresso"
            : null;
    if (theme) {
      pushFrontendCall("change_theme", { theme });
      replyParts.push(`Switched your theme to **${theme}**.`);
    }
  }

  // 2. Popups
  if (
    /\b(disable|enable|dismiss|turn\s+off|turn\s+on|close)\b.*\b(popups?|toasts?|modals?|dialogs?)\b/.test(
      lower,
    )
  ) {
    const action = /\b(enable|turn\s+on)\b/.test(lower)
      ? "enable"
      : /\b(dismiss|close)\b/.test(lower)
        ? "dismiss"
        : "disable";
    pushFrontendCall("manage_popups", { action });
    replyParts.push(`Updated popups (${action}).`);
  }

  // 3. Export PDF/CSV
  if (/\b(export|download)\b.*\b(pdf|csv)\b/.test(lower)) {
    const format = /\bcsv\b/.test(lower) ? "csv" : "pdf";
    pushFrontendCall("export_data", {
      format,
      ...(sessionContext?.pathname ? { page: sessionContext.pathname } : {}),
    });
    replyParts.push(`Triggered **${format.toUpperCase()}** export.`);
  }

  // 4. Logout
  if (/^\s*(log\s*out|sign\s*out)\s*$/i.test(q)) {
    pushFrontendCall("logout", {});
    replyParts.push("Signing you out of Jadwal.");
  }

  // 5. Search by student ID prefix
  const idMatch = q.match(
    /\bid\s+(?:starts?\s+with|like)\s+["']?([a-z0-9-]+)["']?/i,
  );
  if (idMatch) {
    const targetPage =
      user?.role === enums.Role.ADMINISTRATOR
        ? "/admin/students"
        : user?.role === enums.Role.COORDINATOR
          ? "/coordinator/students"
          : "/advisor/students";
    pushFrontendCall("type_in_textbox", {
      page: targetPage,
      target: "search",
      text: idMatch[1],
    });
    link = { label: "Students", to: targetPage };
    replyParts.push(`Filtered students searching for \`${idMatch[1]}\`.`);
  }

  // 6. Filter by semester or clear filters
  if (/\b(clear|reset)\b.*\bfilters?\b/.test(lower)) {
    pushFrontendCall("filter_page", {
      ...(sessionContext?.pathname ? { page: sessionContext.pathname } : {}),
      clear: true,
    });
    replyParts.push("Cleared the active filters.");
  } else {
    const semMatch = q.match(/\bsemester\s*(\d{1,2})\b/i);
    if (semMatch && /\bstudents?\b/i.test(q)) {
      const targetPage =
        user?.role === enums.Role.ADMINISTRATOR
          ? "/admin/students"
          : "/coordinator/students";
      pushFrontendCall("filter_page", {
        page: targetPage,
        filters: { currentSemester: semMatch[1] },
      });
      link = { label: "Students", to: targetPage };
      replyParts.push(
        `Filtered the student directory to **Semester ${semMatch[1]}**.`,
      );
    }
  }

  // 7. Page navigation
  if (
    toolCalls.length === 0 &&
    /\b(go\s+to|open|navigate|take\s+me)\b/.test(lower)
  ) {
    const matchedRoute = [...ALL_WEBSITE_ROUTES]
      .sort((a, b) => b.label.length - a.label.length)
      .find(
        (r) =>
          lower.includes(r.label.toLowerCase()) ||
          lower.includes(r.to.split("/").pop()?.replace(/-/g, " ") || "___"),
      );
    if (matchedRoute) {
      pushFrontendCall("navigate_to_page", {
        to: matchedRoute.to,
        label: matchedRoute.label,
      });
      link = { label: matchedRoute.label, to: matchedRoute.to };
      replyParts.push(`Opening **${matchedRoute.label}**.`);
    }
  }

  // 8. Live DB summary fallback for common data questions
  if (
    toolCalls.length === 0 &&
    /\b(my\s+schedule|my\s+profile|who\s+am\s+i|my\s+wallet|my\s+gpa|my\s+overview)\b/.test(
      lower,
    )
  ) {
    const overview = await executeGetUserOverview({ identifier: "me" }, user);
    if (!overview.error) {
      const u = overview.user;
      const lines = [
        `### ${u.fullName} (${u.role})`,
        `- **Email:** ${u.email}`,
      ];
      if (u.studentProfile) {
        lines.push(
          `- **Student ID:** ${u.studentProfile.studentId} · **Track:** ${u.studentProfile.studentType} · **Major:** ${u.studentProfile.major} · **Semester:** ${u.studentProfile.currentSemester}`,
          `- **GPA:** ${u.studentProfile.gpa} (${u.studentProfile.academicStanding})`,
        );
      }
      if (overview.wallet) {
        lines.push(
          `- **Wallet Balance:** ${overview.wallet.balance} ${overview.wallet.currency}`,
        );
      }
      if (overview.schedule?.entries?.length) {
        lines.push(
          `- **Registered Courses (${overview.schedule.entries.length}):** ${overview.schedule.entries
            .map((e) => e.course?.code || "Course")
            .join(", ")}`,
        );
      }
      return {
        implemented: true,
        brainUnavailable: false,
        dataMutated: false,
        toolCalls: [],
        reply: {
          content: lines.join("\n"),
          mood: "ok",
        },
      };
    }
  }

  if (toolCalls.length > 0) {
    return {
      implemented: true,
      brainUnavailable: false,
      dataMutated: false,
      toolCalls,
      reply: {
        content: replyParts.join(" "),
        mood: "ok",
        ...(link ? { link } : {}),
      },
    };
  }

  // 9. Natural conversational fallback for greetings, small talk, and help
  const firstName = user?.fullName?.split(" ")[0] || "there";
  if (
    /^\s*(hi|hello|hey|good\s+(morning|afternoon|evening)|salam|marhaba)\b/i.test(
      lower,
    )
  ) {
    return {
      implemented: true,
      brainUnavailable: false,
      dataMutated: false,
      toolCalls: [],
      reply: {
        content: `Hey ${firstName}! I'm doing great—ready to help you with anything on Jadwal, from checking schedules and grades to filtering pages or updating records. What would you like to do?`,
        mood: "ok",
      },
    };
  }

  if (
    /\bhow\s+are\s+(you|u)\b|\bhow'?s\s+it\s+going\b|\bwhat'?s\s+up\b/i.test(
      lower,
    )
  ) {
    return {
      implemented: true,
      brainUnavailable: false,
      dataMutated: false,
      toolCalls: [],
      reply: {
        content: `I'm doing great, ${firstName}, thanks for asking! How can I help you on Jadwal today?`,
        mood: "ok",
      },
    };
  }

  if (/\b(who\s+are\s+you|what\s+can\s+you\s+do|help)\b/i.test(lower)) {
    return {
      implemented: true,
      brainUnavailable: false,
      dataMutated: false,
      toolCalls: [],
      reply: {
        content: `I'm **No'ta**, your Jadwal assistant! I can:\n- **Answer questions** about students, courses, schedules, GPA, wallets, and requests\n- **Navigate & filter** any page (e.g. *"show semester 10 students"* or *"find students whose ID starts with 61-"*)\n- **Take actions** like switching themes, exporting PDFs/CSVs, managing popups, or updating records`,
        mood: "ok",
      },
    };
  }

  if (
    /^\s*(thanks?|thank\s+you|thx|cool|ok|okay|great|awesome|nice)\b/i.test(
      lower,
    )
  ) {
    return {
      implemented: true,
      brainUnavailable: false,
      dataMutated: false,
      toolCalls: [],
      reply: {
        content: `Anytime, ${firstName}! Let me know if you need anything else.`,
        mood: "ok",
      },
    };
  }

  if (/^\s*why\??\s*$/i.test(lower)) {
    return {
      implemented: true,
      brainUnavailable: false,
      dataMutated: false,
      toolCalls: [],
      reply: {
        content: `Sorry, I lost my train of thought on that last one. Could you ask me again?`,
        mood: "plain",
      },
    };
  }

  return null;
};

/* ============================================================================
 * Main Conversational & Tool-Calling Agent Loop
 * ========================================================================== */

const runAssistantAgentTurn = async ({
  user,
  message,
  history = [],
  sessionContext = {},
  timeoutMs = AGENT_TIMEOUT_MS,
  signal,
}) => {
  const trimmedMessage = String(message || "").trim();
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      return {
        implemented: true,
        aborted: true,
        toolCalls: [],
        reply: { content: "Stopped generating.", mood: "plain" },
      };
    }
    signal.addEventListener("abort", onExternalAbort, { once: true });
  }
  const timerId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    // Build Gemini multi-turn conversation history
    const contents = [];
    for (const msg of history) {
      const role = msg.role === "assistant" ? "model" : "user";
      const text = String(msg.content || "").trim();
      if (!text) continue;
      // Merge consecutive same-role messages to keep strict user/model alternation
      const prev = contents[contents.length - 1];
      if (prev && prev.role === role) {
        prev.parts[0].text += `\n\n${text}`;
      } else {
        contents.push({ role, parts: [{ text }] });
      }
    }

    if (contents.length > 0 && contents[0].role !== "user") {
      contents.shift();
    }

    if (contents.length > 0 && contents[contents.length - 1].role === "user") {
      contents[contents.length - 1].parts[0].text += `\n\n${trimmedMessage}`;
    } else {
      contents.push({ role: "user", parts: [{ text: trimmedMessage }] });
    }

    const systemInstruction = buildAgentSystemPrompt(user, sessionContext);
    const emittedFrontendCalls = [];
    const emittedLinksMap = new Map();
    const addLink = (rawLabel, rawTo) => {
      if (typeof rawTo !== "string" || !rawTo.startsWith("/")) return;
      const to = rawTo.trim();
      const routeMatch = ALL_WEBSITE_ROUTES.find((r) => r.to === to.split("?")[0]);
      const label =
        (typeof rawLabel === "string" && rawLabel.trim() && rawLabel !== to
          ? rawLabel.trim()
          : routeMatch?.label) || to;
      emittedLinksMap.set(to, { label: label.slice(0, 120), to: to.slice(0, 300) });
    };
    let dataMutated = false;
    let finalText = "";

    if (env.geminiApiKey) {
      for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
        const geminiRes = await callGeminiNative({
          systemInstruction,
          contents,
          tools: getToolsForUser(user),
          signal: controller.signal,
        });

        if (!geminiRes.ok) {
          if (signal?.aborted) {
            return {
              implemented: true,
              aborted: true,
              toolCalls: [],
              reply: { content: "Stopped generating.", mood: "plain" },
            };
          }
          // Try smart local fallback first (including conversational greetings & UI/DB commands)
          const fallback = await runLocalSmartFallback({
            user,
            message: trimmedMessage,
            sessionContext,
          });
          if (fallback) return fallback;

          if (geminiRes.reason === "TIMEOUT") {
            return {
              implemented: true,
              timedOut: true,
              brainUnavailable: false,
              dataMutated,
              toolCalls: emittedFrontendCalls,
              reply: {
                content: "I can't seem to be able to do it, sorry",
                mood: "bad",
              },
            };
          }

          const isOffline =
            geminiRes.reason === "MISSING_API_KEY" ||
            geminiRes.reason === "INVALID_API_KEY" ||
            geminiRes.reason === "API_UNREACHABLE";
          return {
            implemented: !isOffline,
            brainUnavailable: isOffline,
            processingError: !isOffline,
            dataMutated,
            toolCalls: emittedFrontendCalls,
            reply: {
              content: isOffline
                ? "I can't connect to my brain right now, please wait a moment"
                : "sorry, can't process the reply",
              mood: "bad",
            },
          };
        }

        const candidate = geminiRes.payload?.candidates?.[0];
        const modelParts = candidate?.content?.parts || [];
        const functionCalls = modelParts.filter((p) => p.functionCall);
        const textParts = modelParts
          .filter((p) => typeof p.text === "string")
          .map((p) => p.text);

        if (functionCalls.length === 0) {
          finalText = textParts.join("\n").trim();
          break;
        }

        // Append the model's functionCall turn
        contents.push({
          role: "model",
          parts: modelParts,
        });

        // Execute all requested tool calls for this round
        const responseParts = [];
        for (const part of functionCalls) {
          const { name, args: rawArgs = {} } = part.functionCall;
          if (FRONTEND_TOOL_NAMES.has(name)) {
            const normalizedArgs = normalizeFrontendToolArgs(name, rawArgs);
            const descriptor = {
              callId: randomUUID(),
              toolName: name,
              args: normalizedArgs,
              roles: ALL_ROLES,
              danger: false,
              kind: "FRONTEND",
            };
            emittedFrontendCalls.push(descriptor);
            if (name === "navigate_to_page" && normalizedArgs.to) {
              addLink(normalizedArgs.label, normalizedArgs.to);
            } else if (
              (name === "filter_page" ||
                name === "type_in_textbox" ||
                name === "export_data" ||
                name === "click_ui_element") &&
              normalizedArgs.page
            ) {
              addLink(normalizedArgs.page, normalizedArgs.page);
            }
            responseParts.push({
              functionResponse: {
                name,
                response: {
                  result: {
                    queuedOnBrowser: true,
                    toolName: name,
                    args: normalizedArgs,
                  },
                },
              },
            });
          } else if (
            needsConfirmation(name) &&
            canRoleUseBackendTool(user?.role, name)
          ) {
            // A change to data: stop here and ask the user first. The call is
            // kept on the session and only runs from /tool-confirmation.
            const { destructive, done, ...confirmation } = await describeWriteAction(
              name,
              rawArgs,
            );
            const pendingToolCall = {
              callId: randomUUID(),
              toolName: name,
              args: rawArgs,
              roles: [...BACKEND_TOOL_ROLES[name]],
              danger: true,
              kind: "BACKEND",
              confirmation: {
                ...confirmation,
                confirmVariant: destructive ? "destructive" : "default",
              },
            };
            return {
              implemented: true,
              timedOut: false,
              brainUnavailable: false,
              dataMutated,
              toolCalls: [...emittedFrontendCalls, pendingToolCall],
              pendingToolCall,
              reply: {
                content: askToConfirm(confirmation.description),
                mood: "plain",
              },
            };
          } else {
            const result = await executeBackendToolCall(name, rawArgs, user);
            if (result?.mutated) {
              dataMutated = true;
            }
            if (name === "get_user_overview" && result?.user?.id) {
              const targetId = encodeURIComponent(String(result.user.id));
              if (user?.role === enums.Role.STUDENT) {
                addLink("My Schedule", "/student/schedule");
                if (result.user.studentProfile?.studentType === enums.StudentType.ADVISING) {
                  addLink("Financials & Wallet", "/student/financials");
                  addLink("Graduation Plan", "/student/graduation-plan");
                }
              } else if (
                result.user.role === enums.Role.STUDENT &&
                [enums.Role.ADVISOR, enums.Role.COORDINATOR, enums.Role.ADMINISTRATOR].includes(user?.role)
              ) {
                const base =
                  user.role === enums.Role.ADMINISTRATOR
                    ? `/admin/students/${targetId}`
                    : user.role === enums.Role.COORDINATOR
                      ? `/coordinator/students/${targetId}`
                      : `/advisor/students/${targetId}`;
                addLink(`Open ${result.user.fullName}`, base);
                addLink("View Schedule", `${base}/schedule`);
              }
            }
            responseParts.push({
              functionResponse: {
                name,
                response: { result },
              },
            });
          }
        }

        contents.push({
          role: "user",
          parts: responseParts,
        });

        if (round === MAX_TOOL_ROUNDS - 1 && textParts.length > 0) {
          finalText = textParts.join("\n").trim();
        }
      }

      if (!finalText && emittedFrontendCalls.length > 0) {
        finalText = `Done! Executed ${emittedFrontendCalls
          .map((c) => c.toolName.replace(/_/g, " "))
          .join(", ")}.`;
      }

      if (finalText) {
        // Also collect any internal Markdown links `[Label](/route)` into action chips
        const mdLinkRx = /\[([^\]]+)\]\((\/[a-zA-Z0-9/_?=&%-]+)\)/g;
        let m;
        while ((m = mdLinkRx.exec(finalText)) !== null) {
          addLink(m[1], m[2]);
        }
        const links = [...emittedLinksMap.values()].slice(0, 4);
        const primaryLink = links[links.length - 1];
        return {
          implemented: true,
          timedOut: false,
          brainUnavailable: false,
          dataMutated,
          toolCalls: emittedFrontendCalls,
          reply: {
            content: finalText,
            mood: "ok",
            ...(primaryLink ? { link: primaryLink } : {}),
            ...(links.length > 0 ? { links } : {}),
          },
        };
      }
    }

    // When GEMINI_API_KEY is unset, try local smart DB & UI execution first
    const localResult = await runLocalSmartFallback({
      user,
      message: trimmedMessage,
      sessionContext,
    });
    if (localResult) return localResult;

    return {
      implemented: false,
      brainUnavailable: true,
      dataMutated: false,
      toolCalls: [],
      reply: {
        content: "I can't connect to my brain right now, please wait a moment",
        mood: "bad",
      },
    };
  } finally {
    clearTimeout(timerId);
    if (signal) {
      signal.removeEventListener("abort", onExternalAbort);
    }
  }
};

module.exports = {
  AGENT_TIMEOUT_MS,
  EXPOSED_COLLECTIONS,
  GEMINI_FUNCTION_DECLARATIONS,
  FRONTEND_TOOL_NAMES,
  getToolsForUser,
  runAssistantAgentTurn,
  executeBackendToolCall,
};
