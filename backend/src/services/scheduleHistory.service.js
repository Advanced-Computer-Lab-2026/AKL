const { ActivityLog, User } = require("../models");
const { Role, StudentType } = require("../models/enums");
const AppError = require("../utils/AppError");
const { sortAndPage } = require("../utils/sortAndPage");

const ACTIONS = ["SCHEDULE_PROCESS", "SCHEDULE_REOPEN"];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const list = async (
  actor,
  { studentId, q, action, from, to, page, limit },
  { paginate = true } = {},
) => {
  if (![Role.COORDINATOR, Role.ADMINISTRATOR].includes(actor.role)) {
    throw new AppError("Coordinator or administrator access required.", 403, "FORBIDDEN");
  }

  const toAction = (act) => (act === "PROCESSED" ? ACTIONS[0] : ACTIONS[1]);
  let actionFilter = { $in: ACTIONS };
  if (action) {
    if (Array.isArray(action)) {
      const mapped = action.map(toAction);
      actionFilter = mapped.length === 1 ? mapped[0] : { $in: mapped };
    } else {
      actionFilter = toAction(action);
    }
  }

  const filter = {
    entityType: "schedules",
    action: actionFilter,
    entityId: { $exists: true },
  };
  const createdAt = {};
  if (from) createdAt.$gte = new Date(`${from}T00:00:00.000Z`);
  if (to) {
    const exclusiveEnd = new Date(`${to}T00:00:00.000Z`);
    exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate() + 1);
    createdAt.$lt = exclusiveEnd;
  }
  if (Object.keys(createdAt).length > 0) filter.createdAt = createdAt;
  let exportStudent = null;
  if (studentId) {
    const student = await User.findOne({
      _id: studentId,
      role: Role.STUDENT,
      "studentProfile.studentType": StudentType.ADVISING,
    })
      .select("_id fullName studentProfile.studentId")
      .lean();
    if (!student) {
      throw new AppError("Advising student not found.", 404, "STUDENT_NOT_FOUND");
    }
    filter.student = student._id;
    exportStudent = {
      fullName: student.fullName,
      studentId: student.studentProfile.studentId,
    };
  }
  const search = q?.trim();
  if (search) {
    const match = new RegExp(escapeRegex(search), "i");
    const matchingStudents = await User.find({
      role: Role.STUDENT,
      "studentProfile.studentType": StudentType.ADVISING,
      "studentProfile.studentId": match,
    })
      .select("_id")
      .lean();
    const studentIds = matchingStudents.map(({ _id }) => _id);
    filter.$or = [
      { student: { $in: studentIds } },
      { "actorSnapshot.fullName": match },
      { "actorSnapshot.email": match },
    ];
  }

  const candidates = await ActivityLog.find(filter)
    .select("entityId")
    .lean();
  const scheduleIds = [...new Set(candidates.map(({ entityId }) => String(entityId)))];
  if (scheduleIds.length === 0) {
    return paginate
      ? sortAndPage([], { page, limit })
      : { rows: [], student: exportStudent };
  }

  const logs = await ActivityLog.find({
    entityType: "schedules",
    action: { $in: ACTIONS },
    entityId: { $in: scheduleIds },
  })
    .select("action actorSnapshot entityId student details createdAt")
    .populate({
      path: "student",
      select: "fullName role studentProfile.studentId studentProfile.studentType",
    })
    .sort({ createdAt: 1, _id: 1 })
    .lean();

  const versions = new Map();
  const rows = [];
  for (const log of logs) {
    const student = log.student;
    if (
      !student ||
      student.role !== Role.STUDENT ||
      student.studentProfile?.studentType !== StudentType.ADVISING
    ) {
      continue;
    }

    const scheduleId = String(log.entityId);
    const currentVersion = versions.get(scheduleId) ?? 0;
    const recordedVersion = Number(log.details?.scheduleVersion);
    const hasRecordedVersion =
      Number.isInteger(recordedVersion) && recordedVersion > 0;
    let scheduleVersion = currentVersion;

    if (log.action === "SCHEDULE_PROCESS") {
      scheduleVersion = hasRecordedVersion
        ? recordedVersion
        : currentVersion + 1;
      versions.set(scheduleId, Math.max(currentVersion, scheduleVersion));
    } else if (hasRecordedVersion) {
      scheduleVersion = recordedVersion;
      versions.set(scheduleId, Math.max(currentVersion, scheduleVersion));
    }

    rows.push({
      id: String(log._id),
      student: {
        id: String(student._id),
        studentId: student.studentProfile.studentId,
        fullName: student.fullName,
      },
      action: log.action === "SCHEDULE_PROCESS" ? "PROCESSED" : "REOPENED",
      scheduleVersion,
      staff: log.actorSnapshot,
      createdAt: log.createdAt,
      reason:
        log.action === "SCHEDULE_REOPEN" ? log.details?.note ?? null : null,
    });
  }

  const match = search
    ? new RegExp(escapeRegex(search), "i")
    : null;
  const selectedActions = action
    ? Array.isArray(action)
      ? action
      : [action]
    : null;
  const start = from ? new Date(`${from}T00:00:00.000Z`) : null;
  const end = to ? new Date(`${to}T00:00:00.000Z`) : null;
  if (end) end.setUTCDate(end.getUTCDate() + 1);
  const filteredRows = rows.filter((row) => {
    if (selectedActions && !selectedActions.includes(row.action)) return false;
    if (start && row.createdAt < start) return false;
    if (end && row.createdAt >= end) return false;
    if (
      match &&
      !match.test(row.student.studentId ?? "") &&
      !match.test(row.staff.fullName) &&
      !match.test(row.staff.email)
    ) {
      return false;
    }
    return true;
  });

  filteredRows.reverse();
  return paginate
    ? sortAndPage(filteredRows, { page, limit })
    : { rows: filteredRows, student: exportStudent };
};

module.exports = {
  list,
  listForExport: (actor, query) => list(actor, query, { paginate: false }),
};
