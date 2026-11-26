/**
 * @file advisingReminder.service.js
 * @description Evaluates open advising schedules before the advising deadline and sends
 * deduplicated reminder notifications to assigned Advisors and Coordinators (Req 121).
 */

const termName = require("../utils/termName");
const env = require("../config/env");
const { AcademicTerm, Schedule, User } = require("../models");
const {
  AdvisingWorkflowStatus,
  NotificationType,
  RelatedModel,
  Role,
  ScheduleType,
  StudentType,
} = require("../models/enums");
const AppError = require("../utils/AppError");
const { getCurrentTerm } = require("../utils/term");
const { notifyAdvisor, notifyCoordinators } = require("./notification.service");

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Resolves the target academic term either by explicit ID or current active term.
 */
const resolveTargetTerm = async (termId) => {
  if (termId) {
    const term = await AcademicTerm.findById(termId).lean();
    if (!term) {
      throw new AppError("Academic term not found.", 404, "TERM_NOT_FOUND");
    }
    return term;
  }
  return getCurrentTerm();
};

/**
 * Sends deduplicated advising deadline reminders to Advisors (for their own open assigned
 * schedules) and Coordinators (for all open advising schedules in the term) per Req 121.
 *
 * @param {Object} [options]
 * @param {string} [options.termId]
 * @param {boolean} [options.forceWindow=false]
 * @param {Date} [options.now=new Date()]
 * @returns {Promise<{
 *   termId: string,
 *   advisingDeadline: Date,
 *   openSchedulesCount: number,
 *   sentAdvisors: number,
 *   sentCoordinators: number,
 *   skippedReason: string | null
 * }>}
 */
const sendOpenScheduleDeadlineReminders = async ({
  termId,
  forceWindow = false,
  now = new Date(),
} = {}) => {
  const term = await resolveTargetTerm(termId);
  const deadline = new Date(term.advisingDeadline);
  const nowTime = now.getTime();
  const deadlineTime = deadline.getTime();

  if (nowTime > deadlineTime) {
    return {
      termId: String(term._id),
      advisingDeadline: term.advisingDeadline,
      openSchedulesCount: 0,
      sentAdvisors: 0,
      sentCoordinators: 0,
      skippedReason: "DEADLINE_PASSED",
    };
  }

  const reminderWindowMs = Math.max(1, env.advisingReminderDaysBefore || 3) * DAY_MS;
  if (!forceWindow && deadlineTime - nowTime > reminderWindowMs) {
    return {
      termId: String(term._id),
      advisingDeadline: term.advisingDeadline,
      openSchedulesCount: 0,
      sentAdvisors: 0,
      sentCoordinators: 0,
      skippedReason: "OUTSIDE_REMINDER_WINDOW",
    };
  }

  const students = await User.find({
    role: Role.STUDENT,
    isActive: true,
    "studentProfile.studentType": StudentType.ADVISING,
  })
    .select("fullName studentProfile.studentId studentProfile.advisorHistory")
    .lean();

  if (students.length === 0) {
    return {
      termId: String(term._id),
      advisingDeadline: term.advisingDeadline,
      openSchedulesCount: 0,
      sentAdvisors: 0,
      sentCoordinators: 0,
      skippedReason: null,
    };
  }

  const studentIds = students.map((student) => student._id);
  const schedules = await Schedule.find({
    term: term._id,
    student: { $in: studentIds },
    scheduleType: ScheduleType.ADVISING,
  })
    .select("student workflowStatus")
    .lean();

  const scheduleByStudent = new Map(
    schedules.map((schedule) => [String(schedule.student), schedule]),
  );

  // Open schedule = no schedule yet (NOT_STARTED) or workflowStatus !== PROCESSED
  const openStudents = students.filter((student) => {
    const schedule = scheduleByStudent.get(String(student._id));
    return (
      !schedule ||
      schedule.workflowStatus !== AdvisingWorkflowStatus.PROCESSED
    );
  });

  if (openStudents.length === 0) {
    return {
      termId: String(term._id),
      advisingDeadline: term.advisingDeadline,
      openSchedulesCount: 0,
      sentAdvisors: 0,
      sentCoordinators: 0,
      skippedReason: null,
    };
  }

  const openByAdvisor = new Map();
  let unassignedCount = 0;

  for (const student of openStudents) {
    const currentAdvisor = (student.studentProfile?.advisorHistory || []).find(
      (entry) => !entry.endedAt,
    )?.advisor;
    if (!currentAdvisor) {
      unassignedCount += 1;
      continue;
    }
    const advisorKey = String(currentAdvisor);
    if (!openByAdvisor.has(advisorKey)) {
      openByAdvisor.set(advisorKey, []);
    }
    openByAdvisor.get(advisorKey).push(student);
  }

  const ymd = now.toISOString().slice(0, 10);
  const deadlineLabel = deadline.toISOString().slice(0, 10);
  const termLabel = termName(term);

  let sentAdvisors = 0;
  for (const [advisorId, assignedOpenStudents] of openByAdvisor.entries()) {
    const count = assignedOpenStudents.length;
    const sampleNames = assignedOpenStudents
      .slice(0, 3)
      .map(
        (s) =>
          `${s.fullName}${s.studentProfile?.studentId ? ` (${s.studentProfile.studentId})` : ""}`,
      )
      .join(", ");
    const extraSuffix = count > 3 ? ` and ${count - 3} more` : "";

    const created = await notifyAdvisor({
      advisorId,
      type: NotificationType.ADVISING_DEADLINE_REMINDER,
      title: "Advising deadline reminder: open schedules",
      message: `You have ${count} assigned advising schedule${count === 1 ? "" : "s"} still open for ${termLabel} (${sampleNames}${extraSuffix}) before the advising deadline on ${deadlineLabel}.`,
      related: { model: RelatedModel.TERM, id: term._id },
      dedupeKey: `ADVISING_DEADLINE_REMINDER:ADVISOR:${advisorId}:${String(term._id)}:${ymd}`,
    });
    if (created) {
      sentAdvisors += 1;
    }
  }

  const unassignedNote =
    unassignedCount > 0 ? ` (${unassignedCount} unassigned)` : "";
  const coordinatorDocs = await notifyCoordinators({
    type: NotificationType.ADVISING_DEADLINE_REMINDER,
    title: "Advising deadline reminder: open schedules",
    message: `${openStudents.length} advising schedule${openStudents.length === 1 ? " remains" : "s remain"} open for ${termLabel}${unassignedNote} ahead of the advising deadline on ${deadlineLabel}.`,
    related: { model: RelatedModel.TERM, id: term._id },
    dedupeKeyPrefix: `ADVISING_DEADLINE_REMINDER:COORDINATOR:${String(term._id)}:${ymd}`,
  });

  return {
    termId: String(term._id),
    advisingDeadline: term.advisingDeadline,
    openSchedulesCount: openStudents.length,
    sentAdvisors,
    sentCoordinators: coordinatorDocs.length,
    skippedReason: null,
  };
};

module.exports = {
  sendOpenScheduleDeadlineReminders,
};
