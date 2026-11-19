/**
 * @file advisingStudents.service.js
 * @description Reqs 36, 37, 52: ONE list of ALL advising students for an
 * advisor. Each row has the student's ID, full name, GUC email, major, advising
 * reason, assigned advisor, workflow status, blocking step, pending request
 * types and last update time for the current term. The list can be searched
 * (Req 37) and filtered (Req 52: advisor, major, advising reason, schedule
 * status, pending-request type); every filter combines with the others (AND).
 * Paginated.
 */

const { Schedule, User } = require("../models");
const {
  AdvisingReason,
  AdvisingStatus,
  AdvisingWorkflowStatus,
  Major,
  Role,
  StudentType,
} = require("../models/enums");
const { MAX_LIMIT } = require("../config/constants");
const AppError = require("../utils/AppError");
const { getBlockingInfo } = require("../utils/blockingStep");
const {
  PENDING_REQUEST_TYPES,
  getPendingRequestTypesByStudent,
} = require("../utils/pendingRequests");
const { findAdvisingStudent } = require("./academicHistory.service");
const { calculateWorkflowStatuses } = require("./workflowStatus.service");
const { getCurrentTerm } = require("./term.service");

/** Values of the `advisor` filter besides an advisor's id. */
const ADVISOR_FILTER = Object.freeze({ ME: "me", UNASSIGNED: "unassigned" });

/** A 24-character hex MongoDB ObjectId. */
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

/** Students per page unless the client asks for another size (capped at MAX_LIMIT). */
const DEFAULT_PAGE_SIZE = 10;

/** Longest accepted search text. */
const MAX_SEARCH_LENGTH = 100;

const parsePositiveInteger = (value, fallback) => {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : null;
};

/** The enum-backed filters: query key, allowed values and the message for a bad value. */
const ENUM_FILTERS = Object.freeze([
  { key: "major", allowed: Object.values(Major) },
  { key: "advisingReason", allowed: Object.values(AdvisingReason) },
  { key: "scheduleStatus", allowed: Object.values(AdvisingWorkflowStatus) },
]);

/**
 * Validates the list's query: `page`, `limit`, `q` and the filters (`advisor`,
 * `major`, `advisingReason`, `scheduleStatus`, `pendingRequestType`). An empty
 * value means "no filter". Anything invalid is a 400 rather than a silent
 * fallback, so a broken link is noticed.
 */
const parseListQuery = (query = {}) => {
  const { page, limit, q } = query;
  const fieldErrors = {};

  const search = typeof q === "string" ? q.trim() : "";
  if (q !== undefined && typeof q !== "string") {
    fieldErrors.q = ["q must be text"];
  } else if (search.length > MAX_SEARCH_LENGTH) {
    fieldErrors.q = [`q must be at most ${MAX_SEARCH_LENGTH} characters`];
  }

  const parsedPage = parsePositiveInteger(page, 1);
  const parsedLimit = parsePositiveInteger(limit, DEFAULT_PAGE_SIZE);
  if (parsedPage === null) fieldErrors.page = ["page must be a whole number of at least 1"];
  if (parsedLimit === null || parsedLimit > MAX_LIMIT) {
    fieldErrors.limit = [`limit must be a whole number from 1 to ${MAX_LIMIT}`];
  }

  /** "" / missing -> null (no filter); non-text/empty -> null; comma-split or array -> string[]. */
  const listValue = (key) => {
    const raw = query[key];
    if (raw === undefined || raw === "" || (Array.isArray(raw) && raw.length === 0)) return null;
    const items = (Array.isArray(raw) ? raw : String(raw).split(","))
      .map((s) => (typeof s === "string" ? s.trim() : String(s)))
      .filter(Boolean);
    return items.length > 0 ? items : null;
  };

  const filters = {};

  const advisors = listValue("advisor");
  if (advisors !== null) {
    for (const adv of advisors) {
      if (
        !Object.values(ADVISOR_FILTER).includes(adv) &&
        !OBJECT_ID_PATTERN.test(adv)
      ) {
        fieldErrors.advisor = ['advisor must be "me", "unassigned" or an advisor id'];
        break;
      }
    }
  }
  filters.advisor = advisors;

  for (const { key, allowed } of ENUM_FILTERS) {
    const values = listValue(key);
    if (values !== null) {
      for (const val of values) {
        if (!allowed.includes(val)) {
          fieldErrors[key] = [`${key} must be one of: ${allowed.join(", ")}`];
          break;
        }
      }
    }
    filters[key] = values;
  }

  const pendingRequestTypes = listValue("pendingRequestType");
  if (pendingRequestTypes !== null) {
    for (const prt of pendingRequestTypes) {
      if (!PENDING_REQUEST_TYPES.includes(prt)) {
        fieldErrors.pendingRequestType = [
          PENDING_REQUEST_TYPES.length === 0
            ? "No request types are available yet"
            : `pendingRequestType must be one of: ${PENDING_REQUEST_TYPES.join(", ")}`,
        ];
        break;
      }
    }
  }
  filters.pendingRequestType = pendingRequestTypes;

  if (Object.keys(fieldErrors).length > 0) {
    throw new AppError("Invalid list parameters.", 400, "VALIDATION_ERROR", {
      fieldErrors,
    });
  }

  return { page: parsedPage, limit: parsedLimit, search, filters };
};

/** Keeps only the digits, so "64-12345" and "6412345" compare equal. */
const digitsOnly = (value) => String(value ?? "").replace(/\D/g, "");

/**
 * Req 37: does a student match the advisor's search text?
 * - Student ID (XX-XXXX, e.g. 64-12345): any part of it, with or without the
 *   dash ("64-123", "6412345" and "12345" all find 64-12345).
 * - Full name: case-insensitive; every word must appear ("ali man" finds Ali Mansour).
 * - GUC email: any part of it, case-insensitive ("ali.mansour" or the full address).
 * Plain string matching, never a regular expression, so any characters are safe.
 *
 * @param {{ studentId: string|null, fullName: string, email: string }} row
 * @param {string} search - Trimmed, non-empty search text.
 * @returns {boolean}
 */
const matchesSearch = (row, search) => {
  const text = search.toLowerCase();

  const id = String(row.studentId ?? "").toLowerCase();
  const searchDigits = digitsOnly(text);
  const isIdLike = /^[\d\s-]+$/.test(text) && searchDigits.length > 0;
  if (id.includes(text) || (isIdLike && digitsOnly(id).includes(searchDigits))) {
    return true;
  }

  if (String(row.email ?? "").toLowerCase().includes(text)) return true;

  const name = String(row.fullName ?? "").toLowerCase();
  const words = text.split(/\s+/).filter(Boolean);
  return words.length > 0 && words.every((word) => name.includes(word));
};

/**
 * The student's current advisor: the advisorHistory entry that hasn't ended
 * (SchemaPlan.md: StudentProfile.currentAdvisor). `advisor` must be populated.
 *
 * @returns {{ id: string, fullName: string } | null}
 */
const getCurrentAdvisor = (advisorHistory = []) => {
  const advisor = advisorHistory.find((entry) => !entry.endedAt)?.advisor;
  return advisor?._id
    ? { id: String(advisor._id), fullName: advisor.fullName }
    : null;
};

/**
 * The logged-in advisor's own students first; then newest update first;
 * students with no update this term last; then by name.
 */
const compareRows = (a, b) => {
  if (a.isMine !== b.isMine) return a.isMine ? -1 : 1;
  if (a.lastUpdatedAt !== b.lastUpdatedAt) {
    if (!a.lastUpdatedAt) return 1;
    if (!b.lastUpdatedAt) return -1;
    return b.lastUpdatedAt.localeCompare(a.lastUpdatedAt);
  }
  return a.fullName.localeCompare(b.fullName);
};

/**
 * Does a row pass every active filter (AND)? A student with no schedule this
 * term already carries the default status NOT_STARTED, so the schedule-status
 * filter treats "no schedule" as NOT_STARTED.
 *
 * @param {Object} row - A list row.
 * @param {Object} filters - From parseListQuery (null = not filtering on it).
 * @param {string} advisorId - The logged-in advisor.
 * @returns {boolean}
 */
const matchesFilters = (row, filters, advisorId) => {
  const { advisor, major, advisingReason, scheduleStatus, pendingRequestType } = filters;

  if (advisor !== null && advisor.length > 0) {
    const matchesAdvisor = advisor.some((adv) => {
      if (adv === ADVISOR_FILTER.ME) return row.assignedAdvisor?.id === String(advisorId);
      if (adv === ADVISOR_FILTER.UNASSIGNED) return row.assignedAdvisor === null;
      return row.assignedAdvisor?.id === adv;
    });
    if (!matchesAdvisor) return false;
  }

  if (major !== null && major.length > 0 && !major.includes(row.major)) return false;
  if (advisingReason !== null && advisingReason.length > 0 && !advisingReason.includes(row.advisingReason)) return false;
  if (scheduleStatus !== null && scheduleStatus.length > 0 && !scheduleStatus.includes(row.workflowStatus)) return false;
  if (
    pendingRequestType !== null &&
    pendingRequestType.length > 0 &&
    !pendingRequestType.some((type) => row.pendingRequestTypes.includes(type))
  ) {
    return false;
  }
  return true;
};

/**
 * Everything the filter dropdowns need, from the database and the enums, so
 * the frontend hardcodes none of it. Advisors include those removed from the
 * advising system (flagged), so their students can still be filtered.
 */
const buildFilterOptions = (advisors, advisorId) => ({
  advisors: advisors
    .map((advisor) => ({
      id: String(advisor._id),
      fullName: advisor.fullName,
      isMe: String(advisor._id) === String(advisorId),
      isRemoved: advisor.advisorProfile?.advisingStatus === AdvisingStatus.REMOVED,
    }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName)),
  majors: Object.values(Major),
  advisingReasons: Object.values(AdvisingReason),
  scheduleStatuses: Object.values(AdvisingWorkflowStatus),
  pendingRequestTypes: [...PENDING_REQUEST_TYPES],
});

/**
 * Every advising student (active and inactive), left-joined to their schedule
 * for the CURRENT term, narrowed by the search (Req 37: student ID, full name
 * or GUC email) and the filters (Req 52), then sorted (the advisor's own
 * students first) and paged.
 *
 * Paging is done in memory after three batched queries; the advising
 * population is small (the evaluation set is about 10 students). If it grows
 * into the thousands, move the filter, sort and slice into an aggregation
 * pipeline; the response contract stays the same.
 *
 * @param {import("mongoose").Types.ObjectId|string} advisorId - The logged-in advisor, from the JWT.
 * @param {Object} query - Raw query string values: page, limit, q, advisor, major,
 *   advisingReason, scheduleStatus, pendingRequestType.
 * @returns {Promise<{ data: Object[], meta: Object }>}
 */
const listAdvisingStudents = async (advisorId, query) => {
  const { page, limit, search, filters } = parseListQuery(query);
  const term = await getCurrentTerm();

  const [students, advisors] = await Promise.all([
    User.find({
      role: Role.STUDENT,
      "studentProfile.studentType": StudentType.ADVISING,
    })
      .select(
        "fullName email isActive studentProfile.studentId studentProfile.major studentProfile.advisingReason studentProfile.advisorHistory",
      )
      .populate({ path: "studentProfile.advisorHistory.advisor", select: "fullName" })
      .lean(),
    User.find({ role: Role.ADVISOR })
      .select("fullName advisorProfile.advisingStatus")
      .lean(),
  ]);

  // Always scoped to the CURRENT term, so an old term's schedule is never shown.
  const studentIds = students.map((student) => student._id);
  const [schedules, pendingByStudent] = await Promise.all([
    term && students.length > 0
      ? Schedule.find({ term: term._id, student: { $in: studentIds } })
          .select("student scheduleType workflowStatus statusUpdatedAt")
          .lean()
      : [],
    getPendingRequestTypesByStudent(studentIds, term),
  ]);
  const scheduleByStudent = new Map(
    schedules.map((schedule) => [String(schedule.student), schedule]),
  );
  // Req 59: what a pending approval or payment choice does to the status is calculated here.
  const calculated = await calculateWorkflowStatuses(schedules);

  const rows = students.map((student) => {
    const stored = scheduleByStudent.get(String(student._id));
    const shown = stored && calculated.get(String(stored._id));
    const schedule = stored && { ...stored, ...shown };
    const assignedAdvisor = getCurrentAdvisor(student.studentProfile?.advisorHistory);

    return {
      id: String(student._id),
      studentId: student.studentProfile?.studentId ?? null,
      fullName: student.fullName,
      email: student.email,
      major: student.studentProfile?.major ?? null,
      advisingReason: student.studentProfile?.advisingReason ?? null,
      isActive: student.isActive !== false,
      isMine: assignedAdvisor?.id === String(advisorId),
      assignedAdvisor,
      workflowStatus: schedule?.workflowStatus ?? AdvisingWorkflowStatus.NOT_STARTED,
      // Derived from the workflow status, never stored (utils/blockingStep.js).
      blockingStep: getBlockingInfo(schedule ?? null, student),
      pendingRequestTypes: pendingByStudent.get(String(student._id)) ?? [],
      lastUpdatedAt: schedule?.statusUpdatedAt
        ? new Date(schedule.statusUpdatedAt).toISOString()
        : null,
    };
  });

  const matching = rows
    .filter((row) => matchesFilters(row, filters, advisorId))
    .filter((row) => !search || matchesSearch(row, search))
    .sort(compareRows);

  const total = matching.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * limit;

  // A filter counts as active when it's set; the search counts as one too, because "Clear filters" resets it.
  const activeFilterCount =
    Object.values(filters).reduce(
      (sum, val) => sum + (Array.isArray(val) ? val.length : val !== null ? 1 : 0),
      0,
    ) + (search ? 1 : 0);

  return {
    data: matching.slice(start, start + limit),
    meta: {
      page: currentPage,
      limit,
      total,
      totalPages,
      search,
      filters,
      activeFilterCount,
      // All advising students, and how many are the logged-in advisor's, whatever the filters.
      counts: { all: rows.length, mine: rows.filter((row) => row.isMine).length },
      options: buildFilterOptions(advisors, advisorId),
      term: term ? { academicYear: term.academicYear, season: term.season } : null,
    },
  };
};

/**
 * Req 39: one advising student's advising details, for ANY active advisor
 * (the student may be another advisor's or unassigned). Read-only. Everything
 * comes from the database: the student's profile, the CURRENT term's schedule
 * (status and last update) and the blocking step derived from that status.
 *
 * @param {import("mongoose").Types.ObjectId|string} advisorId - The logged-in advisor (from the JWT).
 * @param {string} studentId - The student's user id.
 * @returns {Promise<Object>}
 * @throws {AppError} 400 for a malformed id, 404 when no advising student has this id.
 */
const getAdvisingStudent = async (advisorId, studentId) => {
  const student = await findAdvisingStudent(studentId);
  const profile = student.studentProfile ?? {};
  const term = await getCurrentTerm();

  const stored = term
    ? await Schedule.findOne({ student: student._id, term: term._id })
        .select("scheduleType workflowStatus statusUpdatedAt")
        .lean()
    : null;
  // Req 59: the status shown is calculated from the draft, pending approvals and payment choice.
  const schedule = stored && {
    ...stored,
    ...(await calculateWorkflowStatuses([stored])).get(String(stored._id)),
  };

  const currentAdvisor = (profile.advisorHistory ?? []).find((entry) => !entry.endedAt)
    ?.advisor;
  const assignedAdvisor = currentAdvisor?._id
    ? {
        id: String(currentAdvisor._id),
        fullName: currentAdvisor.fullName,
        email: currentAdvisor.email ?? null,
      }
    : null;

  return {
    id: String(student._id),
    studentId: profile.studentId ?? null,
    fullName: student.fullName,
    email: student.email,
    isActive: student.isActive !== false,
    major: profile.major ?? null,
    currentSemester: profile.currentSemester ?? null,
    gpa: profile.gpa ?? null,
    completedCreditHours: profile.completedCreditHours ?? 0,
    academicStanding: profile.academicStanding ?? null,
    advisingReason: profile.advisingReason ?? null,
    ...(profile.consecutiveProbationSemesters !== undefined
      ? { consecutiveProbationSemesters: profile.consecutiveProbationSemesters }
      : {}),
    isMine: assignedAdvisor?.id === String(advisorId),
    assignedAdvisor,
    // No schedule this term means the advising workflow hasn't started.
    workflowStatus: schedule?.workflowStatus ?? AdvisingWorkflowStatus.NOT_STARTED,
    // Derived from the workflow status, never stored (utils/blockingStep.js).
    blockingStep: getBlockingInfo(schedule ?? null, student),
    lastUpdatedAt: schedule?.statusUpdatedAt
      ? new Date(schedule.statusUpdatedAt).toISOString()
      : null,
    term: term ? { academicYear: term.academicYear, season: term.season } : null,
  };
};

module.exports = {
  ADVISOR_FILTER,
  DEFAULT_PAGE_SIZE,
  MAX_SEARCH_LENGTH,
  getAdvisingStudent,
  listAdvisingStudents,
  matchesFilters,
  matchesSearch,
};
