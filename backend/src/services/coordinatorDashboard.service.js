/**
 * @file coordinatorDashboard.service.js
 * @description Aggregates and serves the Coordinator Pending-Work Dashboard data (Req 122).
 * Shows every student's system-derived workflow status, blocking step, and requests awaiting action,
 * grouped by student type, request type, and Advisor.
 */

const { AcademicTerm, Schedule, User } = require("../models");
const {
  AdvisingWorkflowStatus,
  NormalWorkflowStatus,
  Role,
  StudentType,
} = require("../models/enums");
const AppError = require("../utils/AppError");
const { getCurrentTerm } = require("../utils/term");
const {
  deriveNormalBlockingStep,
  deriveAdvisingLifecycleBucket,
  getBlockingInfo,
} = require("../utils/blockingStep");
const { calculateWorkflowStatuses } = require("./workflowStatus.service");
const { getDetailedPendingRequests } = require("../utils/pendingRequests");

/**
 * Returns the complete pending-work dashboard data for Coordinators (Req 122).
 *
 * @param {Object} query - Validated query parameters
 * @returns {Promise<{
 *   term: Object,
 *   summary: {
 *     byStudentType: Object,
 *     byRequestType: Array,
 *     byAdvisor: Array
 *   },
 *   items: Array,
 *   meta: Object
 * }>}
 */
const getPendingWorkDashboard = async (query = {}) => {
  const term = await getCurrentTerm();
  if (!term) {
    throw new AppError("No active academic term found.", 404, "NO_ACTIVE_TERM");
  }

  // 1. Fetch all active students and all advisors
  const [students, advisors] = await Promise.all([
    User.find({
      role: Role.STUDENT,
      isActive: true,
    })
      .select("fullName email studentProfile createdAt")
      .lean(),
    User.find({
      role: Role.ADVISOR,
    })
      .select("fullName email advisorProfile isActive removedAt")
      .lean(),
  ]);

  const advisorMap = new Map(advisors.map((a) => [String(a._id), a]));
  const studentIds = students.map((s) => s._id);

  // 2. Fetch schedules and pending requests for the current term
  const [schedules, { studentRequestsMap, byRequestType }] = await Promise.all([
    Schedule.find({
      student: { $in: studentIds },
      term: term._id,
    })
      .select(
        "student scheduleType workflowStatus financialStatus statusUpdatedAt createdAt",
      )
      .lean(),
    getDetailedPendingRequests(studentIds, term),
  ]);

  // Req 59: an advising schedule's status takes pending approvals and payment choices into account.
  const calculated = await calculateWorkflowStatuses(schedules);
  const scheduleMap = new Map(
    schedules.map((sch) => [
      String(sch.student),
      { ...sch, ...calculated.get(String(sch._id)) },
    ]),
  );

  // 3. Process every student into a standardized worklist item
  const allRows = students.map((student) => {
    const sId = String(student._id);
    const profile = student.studentProfile || {};
    const studentType = profile.studentType || StudentType.NORMAL;
    const schedule = scheduleMap.get(sId);

    // Resolve active assigned advisor
    const currentAssignment = (profile.advisorHistory || []).find(
      (entry) => !entry.endedAt && entry.advisor,
    );
    const assignedAdvisorId = currentAssignment
      ? String(currentAssignment.advisor)
      : null;
    const assignedAdvisor = assignedAdvisorId
      ? advisorMap.get(assignedAdvisorId)
      : null;

    // Derive workflow status and blocking step strictly system-side
    let workflowStatus;
    let blockingStep;
    let lifecycleStage;

    if (studentType === StudentType.NORMAL) {
      workflowStatus = schedule?.workflowStatus || (schedule ? NormalWorkflowStatus.SCHEDULE_ASSIGNED : "NO_SCHEDULE");
      blockingStep = deriveNormalBlockingStep(workflowStatus);
      lifecycleStage = "normalSwap";
    } else {
      workflowStatus =
        schedule?.workflowStatus || AdvisingWorkflowStatus.NOT_STARTED;
      const info = getBlockingInfo(schedule, student);
      blockingStep = info || {
        by: "NONE",
        text: "Schedule processed; no blocking step",
      };
      lifecycleStage = deriveAdvisingLifecycleBucket(workflowStatus);
    }

    const pendingRequests = studentRequestsMap.get(sId) || [];
    const hasPendingRequests = pendingRequests.length > 0;

    return {
      studentId: sId,
      gucId: profile.studentId || "",
      fullName: student.fullName,
      email: student.email,
      studentType,
      faculty: profile.faculty || "MET",
      major: profile.major || "CS",
      currentSemester: profile.currentSemester ?? 1,
      gpa: profile.gpa ?? null,
      academicStanding: profile.academicStanding || "GOOD_ACADEMIC_STANDING",
      advisor: assignedAdvisor
        ? {
            id: String(assignedAdvisor._id),
            fullName: assignedAdvisor.fullName,
            email: assignedAdvisor.email,
            isRemoved: assignedAdvisor.removedAt != null,
          }
        : null,
      workflowStage: lifecycleStage,
      workflowStatus,
      financialStatus: schedule?.financialStatus || null,
      blockingStep: {
        by: blockingStep.by,
        text: blockingStep.text,
      },
      pendingRequests,
      hasPendingRequests,
      statusUpdatedAt:
        schedule?.statusUpdatedAt || schedule?.createdAt || student.createdAt,
    };
  });

  // 4. Compute Top-Level Groupings across ALL students
  // Grouping 1: byStudentType
  const normalRows = allRows.filter((r) => r.studentType === StudentType.NORMAL);
  const advisingRows = allRows.filter(
    (r) => r.studentType === StudentType.ADVISING,
  );

  const normalStatusBreakdown = {
    NO_SCHEDULE: 0,
    SCHEDULE_ASSIGNED: 0,
    SWAP_REQUEST_OPEN: 0,
    SWAP_COMPLETED: 0,
    SWAP_WITHDRAWN: 0,
    SWAP_EXPIRED: 0,
  };
  for (const r of normalRows) {
    if (normalStatusBreakdown[r.workflowStatus] !== undefined) {
      normalStatusBreakdown[r.workflowStatus] += 1;
    }
  }

  const advisingLifecyclePipeline = {
    draft: 0,
    review: 0,
    changeRequest: 0,
    approval: 0,
    settlement: 0,
    processing: 0,
  };
  const advisingStatusBreakdown = {};
  const advisingBlockedBy = {
    ADVISOR: 0,
    STUDENT: 0,
    COORDINATOR: 0,
    FINANCE: 0,
    NONE: 0,
  };

  for (const r of advisingRows) {
    if (advisingLifecyclePipeline[r.workflowStage] !== undefined) {
      advisingLifecyclePipeline[r.workflowStage] += 1;
    }
    advisingStatusBreakdown[r.workflowStatus] =
      (advisingStatusBreakdown[r.workflowStatus] || 0) + 1;
    const byParty = r.blockingStep?.by || "NONE";
    advisingBlockedBy[byParty] = (advisingBlockedBy[byParty] || 0) + 1;
  }

  const byStudentType = {
    NORMAL: {
      total: normalRows.length,
      statusBreakdown: normalStatusBreakdown,
      openSwapsCount: normalStatusBreakdown.SWAP_REQUEST_OPEN,
      completedSwapsCount: normalStatusBreakdown.SWAP_COMPLETED,
      pendingRequestsCount: normalRows.filter((r) => r.hasPendingRequests).length,
    },
    ADVISING: {
      total: advisingRows.length,
      lifecyclePipeline: advisingLifecyclePipeline,
      statusBreakdown: advisingStatusBreakdown,
      blockedBy: advisingBlockedBy,
      pendingRequestsCount: advisingRows.filter((r) => r.hasPendingRequests).length,
    },
  };

  // Grouping 3: byAdvisor (one bucket per advisor + unassigned bucket)
  const advisorBuckets = advisors.map((adv) => {
    const advId = String(adv._id);
    const assigned = advisingRows.filter((r) => r.advisor?.id === advId);
    const openSchedules = assigned.filter(
      (r) => r.workflowStatus !== AdvisingWorkflowStatus.PROCESSED,
    );
    const processedSchedules = assigned.filter(
      (r) => r.workflowStatus === AdvisingWorkflowStatus.PROCESSED,
    );
    const blockedByAdvisor = assigned.filter(
      (r) => r.blockingStep?.by === Role.ADVISOR,
    );
    const pendingReqs = assigned.filter((r) => r.hasPendingRequests);

    const statusCounts = {};
    for (const r of assigned) {
      statusCounts[r.workflowStatus] =
        (statusCounts[r.workflowStatus] || 0) + 1;
    }

    return {
      advisorId: advId,
      fullName: adv.fullName,
      email: adv.email,
      isRemoved: adv.removedAt != null,
      totalAssignedStudents: assigned.length,
      openSchedulesCount: openSchedules.length,
      processedSchedulesCount: processedSchedules.length,
      blockedByAdvisorCount: blockedByAdvisor.length,
      pendingRequestsCount: pendingReqs.length,
      statusBreakdown: statusCounts,
    };
  });

  const unassignedAdvising = advisingRows.filter((r) => !r.advisor);
  if (unassignedAdvising.length > 0 || advisors.length === 0) {
    const statusCounts = {};
    for (const r of unassignedAdvising) {
      statusCounts[r.workflowStatus] =
        (statusCounts[r.workflowStatus] || 0) + 1;
    }
    advisorBuckets.unshift({
      advisorId: "UNASSIGNED",
      fullName: "Unassigned Advising Students",
      email: null,
      isRemoved: false,
      totalAssignedStudents: unassignedAdvising.length,
      openSchedulesCount: unassignedAdvising.length,
      processedSchedulesCount: 0,
      blockedByAdvisorCount: 0,
      pendingRequestsCount: unassignedAdvising.filter((r) => r.hasPendingRequests).length,
      statusBreakdown: statusCounts,
    });
  }

  // 5. Filter, Sort, and Paginate Student Worklist
  let filtered = [...allRows];

  if (query.studentType && query.studentType.length > 0) {
    const types = Array.isArray(query.studentType) ? query.studentType : [query.studentType];
    filtered = filtered.filter((r) => types.includes(r.studentType));
  }

  if (query.workflowStatus && query.workflowStatus.length > 0) {
    const statuses = Array.isArray(query.workflowStatus) ? query.workflowStatus : [query.workflowStatus];
    filtered = filtered.filter((r) => statuses.includes(r.workflowStatus));
  }

  if (query.blockingBy && query.blockingBy.length > 0) {
    const blockings = Array.isArray(query.blockingBy) ? query.blockingBy : [query.blockingBy];
    filtered = filtered.filter((r) => blockings.includes(r.blockingStep?.by || "NONE"));
  }

  if (query.requestType && query.requestType.length > 0) {
    const reqTypes = Array.isArray(query.requestType) ? query.requestType : [query.requestType];
    filtered = filtered.filter((r) =>
      r.pendingRequests.some((req) => reqTypes.includes(req.type)),
    );
  }

  if (query.advisorId && query.advisorId.length > 0) {
    const advisorsFilter = Array.isArray(query.advisorId) ? query.advisorId : [query.advisorId];
    filtered = filtered.filter((r) => {
      if (advisorsFilter.includes("UNASSIGNED") && r.studentType === StudentType.ADVISING && !r.advisor) {
        return true;
      }
      return r.advisor?.id && advisorsFilter.includes(r.advisor.id);
    });
  }

  if (query.onlyPendingWork) {
    filtered = filtered.filter(
      (r) =>
        r.hasPendingRequests ||
        (r.studentType === StudentType.ADVISING &&
          r.workflowStatus !== AdvisingWorkflowStatus.PROCESSED) ||
        (r.studentType === StudentType.NORMAL &&
          r.workflowStatus === NormalWorkflowStatus.SWAP_REQUEST_OPEN),
    );
  }

  if (query.q) {
    const search = query.q.toLowerCase();
    filtered = filtered.filter(
      (r) =>
        r.fullName.toLowerCase().includes(search) ||
        r.gucId.toLowerCase().includes(search) ||
        r.email.toLowerCase().includes(search),
    );
  }

  // Sort
  const sortBy = query.sortBy || "statusUpdatedAt";
  const isAsc = query.sortOrder === "asc";
  filtered.sort((a, b) => {
    let cmp = 0;
    if (sortBy === "fullName") {
      cmp = a.fullName.localeCompare(b.fullName);
    } else if (sortBy === "studentId") {
      cmp = a.gucId.localeCompare(b.gucId);
    } else {
      const dateA = new Date(a.statusUpdatedAt || 0).getTime();
      const dateB = new Date(b.statusUpdatedAt || 0).getTime();
      cmp = dateA - dateB;
    }
    return isAsc ? cmp : -cmp;
  });

  // Pagination
  const page = Math.max(1, query.page || 1);
  const limit = Math.max(1, Math.min(100, query.limit || 20));
  const total = filtered.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const paginatedItems = filtered.slice((page - 1) * limit, page * limit);

  return {
    term: {
      id: String(term._id),
      season: term.season,
      academicYear: term.academicYear,
      advisingDeadline: term.advisingDeadline,
    },
    summary: {
      byStudentType,
      byRequestType,
      byAdvisor: advisorBuckets,
    },
    items: paginatedItems,
    meta: {
      page,
      limit,
      total,
      totalPages,
    },
  };
};

module.exports = {
  getPendingWorkDashboard,
};
