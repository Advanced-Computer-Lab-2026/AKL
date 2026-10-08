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
const { getCurrentTerm } = require("./term.service");

/** The two views of the list. */
const SCOPES = Object.freeze({ MINE: "mine", OTHERS: "others" });

/** Students per page unless the client asks for another size (capped at MAX_LIMIT). */
const DEFAULT_PAGE_SIZE = 10;

const parsePositiveInteger = (value, fallback) => {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : null;
};

/**
 * Validates `?scope`, `?page` and `?limit`. Invalid values are a 400 rather
 * than a silent fallback, so a broken link is noticed.
 */
const parseListQuery = ({ scope = SCOPES.MINE, page, limit } = {}) => {
  const fieldErrors = {};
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

  return { scope, page: parsedPage, limit: parsedLimit };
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
 * for the CURRENT term, split into "mine" and "others", and paged.
 *
 * Paging is done in memory after two batched queries; the advising population
 * is small (the evaluation set is about 10 students). If it grows into the
 * thousands, move the split, sort and slice into an aggregation pipeline; the
 * response contract stays the same.
 *
 * @param {import("mongoose").Types.ObjectId|string} advisorId - The logged-in advisor, from the JWT.
 * @param {{ scope?: string, page?: string, limit?: string }} query - Raw query string values.
 * @returns {Promise<{ data: Object[], meta: Object }>}
 */
const listAdvisingStudents = async (advisorId, query) => {
  const { scope, page, limit } = parseListQuery(query);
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
          .select("student workflowStatus blockingStep statusUpdatedAt")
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
      blockingStep: schedule?.blockingStep || null,
      lastUpdatedAt: schedule?.statusUpdatedAt
        ? new Date(schedule.statusUpdatedAt).toISOString()
        : null,
    };
  });

  const mine = rows.filter((row) => row.isMine);
  const others = rows.filter((row) => !row.isMine);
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
      counts: { mine: mine.length, others: others.length },
      term: term ? { academicYear: term.academicYear, season: term.season } : null,
    },
  };
};

module.exports = { SCOPES, DEFAULT_PAGE_SIZE, listAdvisingStudents };
