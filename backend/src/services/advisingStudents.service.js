/**
 * @file advisingStudents.service.js
 * @description Req 36: ALL advising students for an advisor, one view at a time:
 * "mine" (students whose current advisor is the logged-in advisor) or "others"
 * (everyone else, including unassigned students). Each row has the student's
 * ID, full name, GUC email, assigned advisor, workflow status, blocking step and
 * last update time for the current term. Paginated.
 */

const { Schedule, User } = require("../models");
const {
  AdvisingWorkflowStatus,
  Role,
  StudentType,
} = require("../models/enums");
const { MAX_LIMIT } = require("../config/constants");
const AppError = require("../utils/AppError");
const { getBlockingInfo } = require("../utils/blockingStep");
const { getCurrentTerm } = require("./term.service");

/** The two views of the list. */
const SCOPES = Object.freeze({ MINE: "mine", OTHERS: "others" });

/** Students per page unless the client asks for another size (capped at MAX_LIMIT). */
const DEFAULT_PAGE_SIZE = 10;

/** Longest accepted search text. */
const MAX_SEARCH_LENGTH = 100;

const parsePositiveInteger = (value, fallback) => {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : null;
};

/**
 * Validates `?scope`, `?page` and `?limit`. Invalid values are a 400 rather
 * than a silent fallback, so a broken link is noticed.
 */
const parseListQuery = ({ scope = SCOPES.MINE, page, limit, q } = {}) => {
  const fieldErrors = {};
  const search = typeof q === "string" ? q.trim() : "";
  if (q !== undefined && typeof q !== "string") {
    fieldErrors.q = ["q must be text"];
  } else if (search.length > MAX_SEARCH_LENGTH) {
    fieldErrors.q = [`q must be at most ${MAX_SEARCH_LENGTH} characters`];
  }
  const parsedPage = parsePositiveInteger(page, 1);
  const parsedLimit = parsePositiveInteger(limit, DEFAULT_PAGE_SIZE);

  if (!Object.values(SCOPES).includes(scope)) {
    fieldErrors.scope = ['scope must be "mine" or "others"'];
  }
  if (parsedPage === null) fieldErrors.page = ["page must be a whole number of at least 1"];
  if (parsedLimit === null || parsedLimit > MAX_LIMIT) {
    fieldErrors.limit = [`limit must be a whole number from 1 to ${MAX_LIMIT}`];
  }

  if (Object.keys(fieldErrors).length > 0) {
    throw new AppError("Invalid list parameters.", 400, "VALIDATION_ERROR", {
      fieldErrors,
    });
  }

  return { scope, page: parsedPage, limit: parsedLimit, search };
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

/** Newest update first; students with no update this term last; then by name. */
const compareRows = (a, b) => {
  if (a.lastUpdatedAt !== b.lastUpdatedAt) {
    if (!a.lastUpdatedAt) return 1;
    if (!b.lastUpdatedAt) return -1;
    return b.lastUpdatedAt.localeCompare(a.lastUpdatedAt);
  }
  return a.fullName.localeCompare(b.fullName);
};

/**
 * Every advising student (active and inactive), left-joined to their schedule
 * for the CURRENT term, optionally narrowed by a search (Req 37: student ID,
 * full name or GUC email; covers ALL advising students, so `counts` reports the
 * matches in both views), split into "mine" and "others", and paged.
 *
 * Paging is done in memory after two batched queries; the advising population
 * is small (the evaluation set is about 10 students). If it grows into the
 * thousands, move the split, sort and slice into an aggregation pipeline; the
 * response contract stays the same.
 *
 * @param {import("mongoose").Types.ObjectId|string} advisorId - The logged-in advisor, from the JWT.
 * @param {{ scope?: string, page?: string, limit?: string, q?: string }} query - Raw query string values.
 * @returns {Promise<{ data: Object[], meta: Object }>}
 */
const listAdvisingStudents = async (advisorId, query) => {
  const { scope, page, limit, search } = parseListQuery(query);
  const term = await getCurrentTerm();

  const students = await User.find({
    role: Role.STUDENT,
    "studentProfile.studentType": StudentType.ADVISING,
  })
    .select(
      "fullName email isActive studentProfile.studentId studentProfile.advisorHistory",
    )
    .populate({ path: "studentProfile.advisorHistory.advisor", select: "fullName" })
    .lean();

  // Always scoped to the CURRENT term, so an old term's schedule is never shown.
  const schedules =
    term && students.length > 0
      ? await Schedule.find({
          term: term._id,
          student: { $in: students.map((student) => student._id) },
        })
          .select("student scheduleType workflowStatus statusUpdatedAt")
          .lean()
      : [];
  const scheduleByStudent = new Map(
    schedules.map((schedule) => [String(schedule.student), schedule]),
  );

  const rows = students.map((student) => {
    const schedule = scheduleByStudent.get(String(student._id));
    const assignedAdvisor = getCurrentAdvisor(student.studentProfile?.advisorHistory);

    return {
      id: String(student._id),
      studentId: student.studentProfile?.studentId ?? null,
      fullName: student.fullName,
      email: student.email,
      isActive: student.isActive !== false,
      isMine: assignedAdvisor?.id === String(advisorId),
      assignedAdvisor,
      workflowStatus: schedule?.workflowStatus ?? AdvisingWorkflowStatus.NOT_STARTED,
      // Derived from the workflow status, never stored (utils/blockingStep.js).
      blockingStep: getBlockingInfo(schedule ?? null, student),
      lastUpdatedAt: schedule?.statusUpdatedAt
        ? new Date(schedule.statusUpdatedAt).toISOString()
        : null,
    };
  });

  const matching = search ? rows.filter((row) => matchesSearch(row, search)) : rows;
  const mine = matching.filter((row) => row.isMine);
  const others = matching.filter((row) => !row.isMine);
  const inScope = (scope === SCOPES.MINE ? mine : others).sort(compareRows);

  const total = inScope.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * limit;

  return {
    data: inScope.slice(start, start + limit),
    meta: {
      page: currentPage,
      limit,
      total,
      totalPages,
      scope,
      search,
      counts: { mine: mine.length, others: others.length },
      term: term ? { academicYear: term.academicYear, season: term.season } : null,
    },
  };
};

module.exports = {
  SCOPES,
  DEFAULT_PAGE_SIZE,
  MAX_SEARCH_LENGTH,
  listAdvisingStudents,
  matchesSearch,
};
