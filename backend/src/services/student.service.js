/**
 * @file student.service.js
 * @description Student search, filtering, detail retrieval, and account management.
 */

const mongoose = require("mongoose");
const { AcademicTerm, Schedule, User } = require("../models");
const {
  AcademicStanding,
  AdvisingWorkflowStatus,
  Major,
  NormalWorkflowStatus,
  Role,
  StudentType,
} = require("../models/enums");
const {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
} = require("../config/constants");
const AppError = require("../utils/AppError");
const {
  BLOCKING_PARTIES,
  getBlockingInfo,
  getStatusesBlockedBy,
} = require("../utils/blockingStep");

const enumValues = (enumObject) => Object.values(enumObject);

const parsePositiveInteger = (value, fallback, maximum) => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return maximum ? Math.min(parsed, maximum) : parsed;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const assertEnum = (value, values, field) => {
  if (value !== undefined && !values.includes(value)) {
    throw new AppError(`Invalid ${field}.`, 400, "VALIDATION_ERROR");
  }
};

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

const buildStudentMatch = (query) => {
  const {
    search,
    studentType,
    advisorId,
    major,
    currentSemester,
    academicStanding,
    accountStatus,
  } = query;

  assertEnum(studentType, enumValues(StudentType), "studentType");
  assertEnum(major, enumValues(Major), "major");
  assertEnum(
    academicStanding,
    enumValues(AcademicStanding),
    "academicStanding",
  );

  const match = { role: Role.STUDENT };
  if (search?.trim()) {
    const pattern = new RegExp(escapeRegex(search.trim()), "i");
    match.$or = [
      { fullName: pattern },
      { email: pattern },
      { "studentProfile.studentId": pattern },
    ];
  }
  if (studentType) match["studentProfile.studentType"] = studentType;
  if (major) match["studentProfile.major"] = major;
  if (academicStanding) {
    match["studentProfile.academicStanding"] = academicStanding;
  }
  if (currentSemester !== undefined) {
    const semester = Number.parseInt(currentSemester, 10);
    if (!Number.isInteger(semester) || semester < 1 || semester > 10) {
      throw new AppError("Invalid currentSemester.", 400, "VALIDATION_ERROR");
    }
    match["studentProfile.currentSemester"] = semester;
  }
  if (accountStatus !== undefined) {
    if (!["ACTIVE", "INACTIVE"].includes(accountStatus)) {
      throw new AppError("Invalid accountStatus.", 400, "VALIDATION_ERROR");
    }
    match.isActive = accountStatus === "ACTIVE";
  }
  if (advisorId !== undefined) {
    if (!mongoose.isValidObjectId(advisorId)) {
      throw new AppError("Invalid advisorId.", 400, "VALIDATION_ERROR");
    }
    match["studentProfile.advisorHistory"] = {
      $elemMatch: { advisor: new mongoose.Types.ObjectId(advisorId), endedAt: null },
    };
  }
  return match;
};

const scheduleLookup = (termId) => ({
  $lookup: {
    from: "schedules",
    let: { studentId: "$_id" },
    pipeline: [
      {
        $match: termId
          ? {
              term: termId,
              $expr: { $eq: ["$student", "$$studentId"] },
            }
          : { _id: null },
      },
      { $project: { _id: 0, scheduleType: 1, workflowStatus: 1 } },
      { $limit: 1 },
    ],
    as: "currentSchedule",
  },
});

const studentProjection = {
  _id: 1,
  fullName: 1,
  email: 1,
  isActive: 1,
  "studentProfile.studentId": 1,
  "studentProfile.studentType": 1,
  "studentProfile.faculty": 1,
  "studentProfile.major": 1,
  "studentProfile.currentSemester": 1,
  "studentProfile.studyGroup": 1,
  "studentProfile.gpa": 1,
  "studentProfile.academicStanding": 1,
  "studentProfile.advisingReason": 1,
  "studentProfile.advisorHistory": 1,
  currentSchedule: 1,
  currentAdvisor: 1,
};

const projectStudent = { $project: studentProjection };

const formatStudent = (student) => {
  const profile = student.studentProfile;
  const schedule = Array.isArray(student.currentSchedule)
    ? student.currentSchedule[0] ?? {}
    : student.currentSchedule ?? {};
  const advisor = student.currentAdvisor;
  return {
    id: String(student._id),
    fullName: student.fullName,
    email: student.email,
    isActive: student.isActive,
    studentProfile: {
      studentId: profile.studentId,
      studentType: profile.studentType,
      faculty: profile.faculty,
      major: profile.major,
      currentSemester: profile.currentSemester,
      studyGroup: profile.studyGroup,
      gpa: profile.gpa ?? null,
      academicStanding: profile.academicStanding,
      advisingReason: profile.advisingReason ?? null,
      assignedAdvisor: advisor
        ? { id: String(advisor._id), fullName: advisor.fullName, email: advisor.email }
        : null,
      workflowStatus: schedule.workflowStatus ?? null,
      // Derived from the workflow status (utils/blockingStep.js), not stored.
      blockingStep:
        profile.studentType === StudentType.ADVISING
          ? getBlockingInfo(schedule.workflowStatus ? schedule : null, student)
          : null,
    },
  };
};

const listStudents = async (query = {}) => {
  const page = parsePositiveInteger(query.page, DEFAULT_PAGE);
  const limit = parsePositiveInteger(query.limit, DEFAULT_LIMIT, MAX_LIMIT);
  const term = await getCurrentTerm();
  const match = buildStudentMatch(query);
  const workflowValues = [
    ...enumValues(NormalWorkflowStatus),
    ...enumValues(AdvisingWorkflowStatus),
  ];
  assertEnum(query.workflowStatus, workflowValues, "workflowStatus");

  const pipeline = [
    { $match: match },
    scheduleLookup(term?._id),
    {
      $addFields: {
        currentSchedule: { $arrayElemAt: ["$currentSchedule", 0] },
        currentAdvisorId: {
          $arrayElemAt: [
            {
              $map: {
                input: {
                  $filter: {
                    input: "$studentProfile.advisorHistory",
                    as: "assignment",
                    cond: { $eq: ["$$assignment.endedAt", null] },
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
  ];

  if (query.workflowStatus !== undefined) {
    pipeline.push({ $match: { "currentSchedule.workflowStatus": query.workflowStatus } });
  }
  if (query.blockingStep !== undefined) {
    // blockingStep is derived from workflowStatus, so filter by the statuses
    // that wait on the requested party (?blockingStep=STUDENT|ADVISOR|COORDINATOR).
    assertEnum(query.blockingStep, BLOCKING_PARTIES, "blockingStep");
    const { statuses, notStarted } = getStatusesBlockedBy(query.blockingStep);
    const anyOf = [{ "currentSchedule.workflowStatus": { $in: statuses } }];
    if (notStarted) {
      anyOf.push({
        // No schedule yet counts as NOT_STARTED (null also matches a missing field).
        "currentSchedule.workflowStatus": { $in: [AdvisingWorkflowStatus.NOT_STARTED, null] },
        currentAdvisorId: notStarted === "withAdvisor" ? { $ne: null } : null,
      });
    }
    pipeline.push({
      $match: { "studentProfile.studentType": StudentType.ADVISING, $or: anyOf },
    });
  }

  pipeline.push(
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
    projectStudent,
    {
      $facet: {
        data: [{ $sort: { fullName: 1, _id: 1 } }, { $skip: (page - 1) * limit }, { $limit: limit }],
        count: [{ $count: "total" }],
      },
    },
  );

  const [result] = await User.aggregate(pipeline);
  return {
    data: (result?.data ?? []).map(formatStudent),
    meta: { page, limit, total: result?.count?.[0]?.total ?? 0 },
  };
};

const getStudent = async (studentId) => {
  if (!mongoose.isValidObjectId(studentId)) {
    throw new AppError("Invalid student ID.", 400, "INVALID_STUDENT_ID");
  }
  const student = await User.findOne({ _id: studentId, role: Role.STUDENT })
    .select("fullName email isActive studentProfile")
    .populate({ path: "studentProfile.advisorHistory.advisor", select: "fullName email" })
    .lean();
  if (!student) throw new AppError("Student not found.", 404, "STUDENT_NOT_FOUND");

  const term = await getCurrentTerm();
  const schedule = term
    ? await Schedule.findOne({ student: student._id, term: term._id })
        .select("workflowStatus blockingStep")
        .lean()
    : null;
  const activeAdvisor = student.studentProfile.advisorHistory.find((item) => !item.endedAt)?.advisor;
  return formatStudent({
    ...student,
    currentSchedule: schedule ? [schedule] : [],
    currentAdvisor: activeAdvisor,
  });
};

const setStudentAccountStatus = async (studentId, isActive) => {
  if (!mongoose.isValidObjectId(studentId)) {
    throw new AppError("Invalid student ID.", 400, "INVALID_STUDENT_ID");
  }
  const student = await User.findOneAndUpdate(
    { _id: studentId, role: Role.STUDENT },
    { $set: { isActive } },
    { new: true, runValidators: true },
  )
    .select("_id fullName email role isActive")
    .lean();
  if (!student) throw new AppError("Student not found.", 404, "STUDENT_NOT_FOUND");
  return student;
};

module.exports = { listStudents, getStudent, setStudentAccountStatus };
