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
      {
        $project: {
          _id: 0,
          workflowStatus: 1,
          blockingStep: 1,
          statusUpdatedAt: 1,
        },
      },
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
  workflowStatus: 1,
  blockingStep: 1,
  lastUpdatedAt: 1,
};

const projectStudent = { $project: studentProjection };

const formatStudent = (student) => {
  const profile = student.studentProfile;
  const schedule = Array.isArray(student.currentSchedule)
    ? student.currentSchedule[0] ?? {}
    : student.currentSchedule ?? {};
  const advisor = student.currentAdvisor;
  const workflowStatus =
    student.workflowStatus ??
    schedule.workflowStatus ??
    (profile.studentType === StudentType.ADVISING
      ? AdvisingWorkflowStatus.NOT_STARTED
      : NormalWorkflowStatus.SCHEDULE_ASSIGNED);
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
      workflowStatus,
      blockingStep: student.blockingStep ?? schedule.blockingStep ?? null,
      lastUpdatedAt:
        student.lastUpdatedAt ?? schedule.statusUpdatedAt ?? null,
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
        workflowStatus: {
          $ifNull: [
            { $arrayElemAt: ["$currentSchedule.workflowStatus", 0] },
            {
              $cond: [
                { $eq: ["$studentProfile.studentType", StudentType.ADVISING] },
                AdvisingWorkflowStatus.NOT_STARTED,
                NormalWorkflowStatus.SCHEDULE_ASSIGNED,
              ],
            },
          ],
        },
        blockingStep: {
          $arrayElemAt: ["$currentSchedule.blockingStep", 0],
        },
        lastUpdatedAt: {
          $arrayElemAt: ["$currentSchedule.statusUpdatedAt", 0],
        },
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
    pipeline.push({ $match: { workflowStatus: query.workflowStatus } });
  }
  if (query.blockingStep !== undefined) {
    pipeline.push({ $match: { blockingStep: query.blockingStep } });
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
        .select("workflowStatus blockingStep statusUpdatedAt")
        .lean()
    : null;
  const activeAdvisor = student.studentProfile.advisorHistory.find((item) => !item.endedAt)?.advisor;
  return formatStudent({
    ...student,
    currentSchedule: schedule ? [schedule] : [],
    workflowStatus:
      schedule?.workflowStatus ??
      (student.studentProfile.studentType === StudentType.ADVISING
        ? AdvisingWorkflowStatus.NOT_STARTED
        : NormalWorkflowStatus.SCHEDULE_ASSIGNED),
    blockingStep: schedule?.blockingStep ?? null,
    lastUpdatedAt: schedule?.statusUpdatedAt ?? null,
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
