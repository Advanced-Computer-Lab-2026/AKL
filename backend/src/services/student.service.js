/**
 * @file student.service.js
 * @description Student search, filtering, detail retrieval, and account management.
 */

const mongoose = require("mongoose");
const { AcademicTerm, User, ActivityLog } = require("../models");
const {
  AcademicStanding,
  AdvisingStatus,
  AdvisingWorkflowStatus,
  Major,
  NormalWorkflowStatus,
  NotificationType,
  RelatedModel,
  Role,
  ScheduleType,
  StudentType,
} = require("../models/enums");
const { notifyAdvisor } = require("./notification.service");
const {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
} = require("../config/constants");
const AppError = require("../utils/AppError");
const { resolveStudyGroup } = require("../utils/studyGroup");
const { REQUESTS_LOOKUP, calculatedStatusExpression } = require("../utils/workflowStatus");
const {
  BLOCKING_PARTIES,
  getBlockingInfo,
  getStatusesBlockedBy,
} = require("../utils/blockingStep");

/* ------------------------------ Helpers ------------------------------ */

const parsePositiveInteger = (value, fallback, maximum) => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return maximum ? Math.min(parsed, maximum) : parsed;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const validationError = (message) =>
  new AppError(message, 400, "VALIDATION_ERROR");

const assertEnum = (value, allowed, field) => {
  if (value !== undefined && !allowed.includes(value)) {
    throw validationError(`Invalid ${field}.`);
  }
};

const assertObjectId = (value, label, code = "VALIDATION_ERROR") => {
  if (!mongoose.isValidObjectId(value)) {
    throw new AppError(`Invalid ${label}.`, 400, code);
  }
};

const studentNotFound = () =>
  new AppError("Student not found.", 404, "STUDENT_NOT_FOUND");

const getCurrentTerm = async () => {
  const now = new Date();
  return AcademicTerm.findOne({
    termStart: { $lte: now },
    termEnd: { $gte: now },
  })
    .sort({ termStart: -1 })
    .select("_id")
    .lean();
};

/* ------------------------------ Filters ------------------------------ */

const ENUM_FILTERS = {
  studentType: [StudentType, "studentProfile.studentType"],
  major: [Major, "studentProfile.major"],
  academicStanding: [AcademicStanding, "studentProfile.academicStanding"],
};

const REGEX_FILTERS = {
  studentId: "studentProfile.studentId",
  fullName: "fullName",
  email: "email",
};

const WORKFLOW_STATUSES = [
  ...Object.values(NormalWorkflowStatus),
  ...Object.values(AdvisingWorkflowStatus),
];

const buildStudentMatch = (query) => {
  const match = { role: Role.STUDENT };

  for (const [param, [enumObject, path]] of Object.entries(ENUM_FILTERS)) {
    assertEnum(query[param], Object.values(enumObject), param);
    if (query[param]) match[path] = query[param];
  }

  for (const [param, path] of Object.entries(REGEX_FILTERS)) {
    const value = query[param]?.trim();
    if (value) match[path] = new RegExp(escapeRegex(value), "i");
  }

  if (query.currentSemester !== undefined) {
    const semester = Number.parseInt(query.currentSemester, 10);
    if (!(semester >= 1 && semester <= 10)) {
      throw validationError("Invalid currentSemester.");
    }
    match["studentProfile.currentSemester"] = semester;
  }

  assertEnum(query.accountStatus, ["ACTIVE", "INACTIVE"], "accountStatus");
  if (query.accountStatus) match.isActive = query.accountStatus === "ACTIVE";

  if (query.assignedAdvisor !== undefined) {
    assertObjectId(query.assignedAdvisor, "assignedAdvisor");
    match["studentProfile.advisorHistory"] = {
      $elemMatch: {
        advisor: new mongoose.Types.ObjectId(query.assignedAdvisor),
        endedAt: null,
      },
    };
  }

  return match;
};

/* ------------------------- Pipeline & output ------------------------- */

const DEFAULT_WORKFLOW_STATUS = {
  $cond: [
    { $eq: ["$studentProfile.studentType", StudentType.ADVISING] },
    AdvisingWorkflowStatus.NOT_STARTED,
    NormalWorkflowStatus.SCHEDULE_ASSIGNED,
  ],
};

const PROFILE_FIELDS = [
  "studentId",
  "studentType",
  "faculty",
  "major",
  "currentSemester",
  "studyGroup",
  "gpa",
  "academicStanding",
  "advisingReason",
  "consecutiveProbationSemesters",
];

const studentProjection = {
  _id: 1,
  fullName: 1,
  email: 1,
  isActive: 1,
  ...Object.fromEntries(PROFILE_FIELDS.map((f) => [`studentProfile.${f}`, 1])),
  currentAdvisor: 1,
  workflowStatus: 1,
  lastUpdatedAt: 1,
  scheduleGroup: 1,
};

/**
 * Single source of truth for "a student + current-term schedule + current advisor".
 * Used by both the list and the detail endpoints.
 */
const buildStudentPipeline = (match, termId, postMatch = {}) => [
  { $match: match },
  ...(termId
    ? [
        {
          $lookup: {
            from: "schedules",
            localField: "_id",
            foreignField: "student",
            pipeline: [
              { $match: { term: termId } },
              { $limit: 1 },
              // Req 59: the status shown is calculated, not just the stored one (utils/workflowStatus.js).
              REQUESTS_LOOKUP,
              { $addFields: { calculatedStatus: calculatedStatusExpression() } },
              // The tutorial the student is assigned to, for the study group shown.
              {
                $lookup: {
                  from: "scheduleTemplates",
                  localField: "template",
                  foreignField: "_id",
                  pipeline: [{ $project: { _id: 0, templateIdentifier: 1 } }],
                  as: "templateDoc",
                },
              },
              {
                $project: {
                  _id: 0,
                  groupNumber: 1,
                  tutorialGroupNumber: { $ifNull: ["$tutorialGroupNumber", "$groupNumber"] },
                  tutorial: { $ifNull: [{ $toString: "$tutorialNumber" }, { $arrayElemAt: ["$templateDoc.templateIdentifier", 0] }] },
                  workflowStatus: "$calculatedStatus",
                  statusUpdatedAt: {
                    $cond: [
                      { $eq: ["$calculatedStatus", "$workflowStatus"] },
                      "$statusUpdatedAt",
                      { $max: "$requests.updatedAt" },
                    ],
                  },
                },
              },
            ],
            as: "currentSchedule",
          },
        },
        {
          $unwind: {
            path: "$currentSchedule",
            preserveNullAndEmptyArrays: true,
          },
        },
      ]
    : []),
  {
    $addFields: {
      workflowStatus: {
        $ifNull: ["$currentSchedule.workflowStatus", DEFAULT_WORKFLOW_STATUS],
      },
      lastUpdatedAt: "$currentSchedule.statusUpdatedAt",
      scheduleGroup: {
        groupNumber: { $ifNull: ["$currentSchedule.groupNumber", null] },
        tutorialGroupNumber: { $ifNull: ["$currentSchedule.tutorialGroupNumber", null] },
        tutorial: { $ifNull: ["$currentSchedule.tutorial", null] },
      },
      currentAdvisorId: {
        $arrayElemAt: [
          {
            $map: {
              input: {
                $filter: {
                  input: "$studentProfile.advisorHistory",
                  as: "assignment",
                  // An assignment with no endedAt field at all is still current;
                  // inside an aggregation a missing field is not equal to null.
                  cond: {
                    $eq: [{ $ifNull: ["$$assignment.endedAt", null] }, null],
                  },
                },
              },
              as: "assignment",
              in: "$$assignment.advisor",
            },
          },
          0,
        ],
      },
    },
  },
  ...(Object.keys(postMatch).length ? [{ $match: postMatch }] : []),
  {
    $lookup: {
      from: "users",
      localField: "currentAdvisorId",
      foreignField: "_id",
      pipeline: [{ $project: { fullName: 1, email: 1 } }],
      as: "currentAdvisor",
    },
  },
  { $unwind: { path: "$currentAdvisor", preserveNullAndEmptyArrays: true } },
  { $project: studentProjection },
];

/**
 * What an advising student's schedule is waiting for: { by, text } or null.
 * Normal students have no blocking step. A student with no schedule yet has
 * already been given the default NOT_STARTED status by the pipeline.
 */
const deriveBlockingStep = (studentProfile, workflowStatus, currentAdvisor) =>
  studentProfile.studentType === StudentType.ADVISING
    ? getBlockingInfo(
        { scheduleType: ScheduleType.ADVISING, workflowStatus },
        {
          studentProfile: {
            advisorHistory: currentAdvisor
              ? [{ advisor: currentAdvisor._id }]
              : [],
          },
        },
      )
    : null;

// Input is always an aggregation result, so the projection already limits `studentProfile`.
const formatStudent = ({
  _id,
  fullName,
  email,
  isActive,
  studentProfile,
  currentAdvisor,
  workflowStatus,
  lastUpdatedAt,
  scheduleGroup,
}) => ({
  id: String(_id),
  fullName,
  email,
  isActive,
  studentProfile: {
    ...studentProfile,
    // The current schedule's group, which follows tutorial assignments and swaps; the stored value only until there is one.
    studyGroup: resolveStudyGroup(scheduleGroup, studentProfile.studyGroup),
    gpa: studentProfile.gpa ?? null,
    advisingReason: studentProfile.advisingReason ?? null,
    ...(studentProfile.consecutiveProbationSemesters !== undefined
      ? {
          consecutiveProbationSemesters:
            studentProfile.consecutiveProbationSemesters,
        }
      : {}),
    assignedAdvisor: currentAdvisor
      ? {
          id: String(currentAdvisor._id),
          fullName: currentAdvisor.fullName,
          email: currentAdvisor.email,
        }
      : null,
    workflowStatus,
    // Derived from the workflow status (utils/blockingStep.js), never stored.
    blockingStep: deriveBlockingStep(studentProfile, workflowStatus, currentAdvisor),
    lastUpdatedAt: lastUpdatedAt ?? null,
  },
});

/**
 * Filters applied after the schedule and advisor are joined. The blocking step
 * is derived from the workflow status, so `?blockingStep=STUDENT|ADVISOR|COORDINATOR`
 * becomes "the statuses that wait on that party" (utils/blockingStep.js). A
 * student with no schedule counts as NOT_STARTED (the pipeline defaults it), and
 * NOT_STARTED waits on the advisor if one is assigned, otherwise on the coordinator.
 */
const buildPostMatch = (query) => {
  const postMatch = {};
  if (query.workflowStatus !== undefined) {
    postMatch.workflowStatus = query.workflowStatus;
  }

  if (query.blockingStep !== undefined) {
    assertEnum(query.blockingStep, BLOCKING_PARTIES, "blockingStep");
    const { statuses, notStarted } = getStatusesBlockedBy(query.blockingStep);
    const anyOf = [{ workflowStatus: { $in: statuses } }];
    if (notStarted) {
      anyOf.push({
        workflowStatus: AdvisingWorkflowStatus.NOT_STARTED,
        currentAdvisorId: notStarted === "withAdvisor" ? { $ne: null } : null,
      });
    }
    postMatch["studentProfile.studentType"] = StudentType.ADVISING;
    postMatch.$or = anyOf;
  }

  return postMatch;
};

/* ------------------------------ Public API ------------------------------ */

const listStudents = async (query = {}) => {
  const page = parsePositiveInteger(query.page, DEFAULT_PAGE);
  const limit = parsePositiveInteger(query.limit, DEFAULT_LIMIT, MAX_LIMIT);
  assertEnum(query.workflowStatus, WORKFLOW_STATUSES, "workflowStatus");
  const match = buildStudentMatch(query);

  const postMatch = buildPostMatch(query);

  const term = await getCurrentTerm();
  const [result] = await User.aggregate([
    ...buildStudentPipeline(match, term?._id, postMatch),
    {
      $facet: {
        data: [
          { $sort: { fullName: 1, _id: 1 } },
          { $skip: (page - 1) * limit },
          { $limit: limit },
        ],
        count: [{ $count: "total" }],
      },
    },
  ]);

  return {
    data: (result?.data ?? []).map(formatStudent),
    meta: { page, limit, total: result?.count?.[0]?.total ?? 0 },
  };
};

const getStudent = async (studentId) => {
  assertObjectId(studentId, "student ID", "INVALID_STUDENT_ID");
  const term = await getCurrentTerm();
  const [student] = await User.aggregate(
    buildStudentPipeline(
      { _id: new mongoose.Types.ObjectId(studentId), role: Role.STUDENT },
      term?._id,
    ),
  );
  if (!student) throw studentNotFound();
  return formatStudent(student);
};

const setStudentAccountStatus = async (studentId, isActive) => {
  assertObjectId(studentId, "student ID", "INVALID_STUDENT_ID");
  const student = await User.findOneAndUpdate(
    { _id: studentId, role: Role.STUDENT },
    { $set: { isActive } },
    { new: true, runValidators: true },
  )
    .select("_id fullName email role isActive")
    .lean();
  if (!student) throw studentNotFound();
  return student;
};

/**
 * Every advisor, for the "assigned advisor" filter of the student list and the
 * advisor picker on the assignment page. Read from the database, so advisors
 * who have no students yet (and advisors who were removed from the advising
 * system, flagged) are included. `email` is what the assign endpoint expects.
 *
 * @returns {Promise<Array<{ id: string, fullName: string, email: string, isRemoved: boolean }>>}
 */
const listAdvisorOptions = async () => {
  const advisors = await User.find({ role: Role.ADVISOR })
    .select("fullName email advisorProfile.advisingStatus")
    .lean();

  return advisors
    .map((advisor) => ({
      id: String(advisor._id),
      fullName: advisor.fullName,
      email: advisor.email,
      isRemoved: advisor.advisorProfile?.advisingStatus === AdvisingStatus.REMOVED,
    }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
};

/**
 * Assigns or reassigns an advisor to an advising student.
 *
 * @param {string} studentId - The student's ID.
 * @param {string} advisorEmail - The advisor's GUC email.
 * @param {import("mongoose").Types.ObjectId} coordinatorId - The coordinator performing the action.
 * @returns {Promise<void>}
 * @throws {AppError} 404 if student or advisor not found.
 */
const assignAdvisor = async (studentId, advisorEmail, coordinatorId) => {
  assertObjectId(studentId, "student ID", "INVALID_STUDENT_ID");

  const advisor = await User.findOne({
    email: advisorEmail,
    role: Role.ADVISOR,
    "advisorProfile.advisingStatus": "ACTIVE",
  });

  if (!advisor) {
    throw new AppError("Active advisor not found with the provided email.", 404, "ADVISOR_NOT_FOUND");
  }

  const student = await User.findById(studentId);
  if (!student || student.role !== Role.STUDENT) {
    throw studentNotFound();
  }

  const now = new Date();

  // Close current assignment
  const currentAssignment = student.studentProfile.advisorHistory.find(
    (entry) => !entry.endedAt,
  );

  if (currentAssignment) {
    currentAssignment.endedAt = now;
    currentAssignment.endedBy = coordinatorId;
  }

  // Create new assignment
  student.studentProfile.advisorHistory.push({
    advisor: advisor._id,
    assignedAt: now,
    assignedBy: coordinatorId,
  });

  await student.save();

  // Log the action
  await ActivityLog.create({
    actor: coordinatorId,
    actorSnapshot: {
      fullName: "Coordinator",
      email: "coordinator@guc.edu.eg",
      role: Role.COORDINATOR,
    },
    action: "ADVISOR_ASSIGNED",
    entityType: "User",
    entityId: student._id,
    student: student._id,
    details: {
      advisorEmail: advisor.email,
      studentEmail: student.email,
    },
  });

  await notifyAdvisor({
    advisorId: advisor._id,
    type: NotificationType.ADVISOR_STUDENT_ASSIGNED,
    title: "New advising student assigned",
    message: `${student.fullName} (${student.studentProfile.studentId}) has been assigned to you for academic advising.`,
    related: { model: RelatedModel.USER, id: student._id },
  });
};

module.exports = {
  listStudents,
  getStudent,
  setStudentAccountStatus,
  listAdvisorOptions,
  assignAdvisor,
};
