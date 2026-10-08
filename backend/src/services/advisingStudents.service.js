/**
 * @file advisingStudents.service.js
 * @description Req 36: the list of ALL advising students for an advisor, with
 * each student's assigned advisor, workflow status, blocking step and last
 * update time for the current term. The advisor's own students come first.
 */

const { Schedule, User } = require("../models");
const {
  AdvisingWorkflowStatus,
  Role,
  StudentType,
} = require("../models/enums");
const { getCurrentTerm } = require("./term.service");

/**
 * The student's current advisor: the advisorHistory entry that hasn't ended
 * (SchemaPlan.md: StudentProfile.currentAdvisor). `advisor` must be populated.
 *
 * @param {Object[]} [advisorHistory]
 * @returns {{ id: string, fullName: string } | null}
 */
const getCurrentAdvisor = (advisorHistory = []) => {
  const advisor = advisorHistory.find((entry) => !entry.endedAt)?.advisor;
  return advisor?._id
    ? { id: String(advisor._id), fullName: advisor.fullName }
    : null;
};

/** Mine first; then newest update first (no update last); then by name. */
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
 * Every advising student (active and inactive), left-joined to their schedule
 * for the CURRENT term. A student with no schedule this term shows NOT_STARTED
 * with no blocking step and no update time. Only list fields leave the server.
 *
 * @param {import("mongoose").Types.ObjectId|string} advisorId - The logged-in advisor, from the JWT.
 * @returns {Promise<{ term: Object|null, students: Object[], counts: { mine: number, others: number } }>}
 */
const listAdvisingStudents = async (advisorId) => {
  const term = await getCurrentTerm();

  const students = await User.find({
    role: Role.STUDENT,
    "studentProfile.studentType": StudentType.ADVISING,
  })
    .select("fullName isActive studentProfile.studentId studentProfile.advisorHistory")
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

  const rows = students
    .map((student) => {
      const schedule = scheduleByStudent.get(String(student._id));
      const assignedAdvisor = getCurrentAdvisor(
        student.studentProfile?.advisorHistory,
      );

      return {
        id: String(student._id),
        fullName: student.fullName,
        studentId: student.studentProfile?.studentId ?? null,
        isActive: student.isActive !== false,
        isMine: assignedAdvisor?.id === String(advisorId),
        assignedAdvisor,
        workflowStatus:
          schedule?.workflowStatus ?? AdvisingWorkflowStatus.NOT_STARTED,
        blockingStep: schedule?.blockingStep || null,
        lastUpdatedAt: schedule?.statusUpdatedAt
          ? new Date(schedule.statusUpdatedAt).toISOString()
          : null,
      };
    })
    .sort(compareRows);

  const mine = rows.filter((row) => row.isMine).length;

  return {
    term: term ? { academicYear: term.academicYear, season: term.season } : null,
    students: rows,
    counts: { mine, others: rows.length - mine },
  };
};

module.exports = { listAdvisingStudents };
