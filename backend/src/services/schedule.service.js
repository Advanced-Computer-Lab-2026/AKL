/**
 * @file schedule.service.js
 * @description Assigns normal students to a schedule template and serves weekly schedule views
 * (SchemaPlan.md 3.4, Req 30-31).
 */

const { mongoose } = require("../models/modelUtils");
const {
  User,
  Schedule,
  ScheduleTemplate,
  GroupSchedule,
  SlotGroup,
  Course,
  ActivityLog,
} = require("../models");
const { Day, Role, StudentType, ScheduleType, AdvisingWorkflowStatus } = require("../models/enums");
const AppError = require("../utils/AppError");
const transaction = require("../utils/transaction");
const { parseTutorial, resolveTutorialGroupNumber, invalidateOpenRequests } = require("./tutorialSwapState.service");
const { creditHoursOf } = require("../utils/creditHours");
const { getCurrentTerm } = require("../utils/term");
const { findClash } = require("./scheduleEntry.service");
const { findLockingPlan } = require("./graduationPlanLock.service");
const { calculateWorkflowStatuses } = require("./workflowStatus.service");
const { projectTiming } = require("../utils/bachelorProject");

const PRIMARY_SLOT_FIELDS = ["lectureSlot", "tutorialSlot", "labSlot"];
const SLOT_FIELDS = [...PRIMARY_SLOT_FIELDS, "lectureSlot2", "tutorialSlot2", "labSlot2"];
/** Advising drafts a student must not see yet. READY_FOR_STUDENT_REVIEW and later are visible. */
const HIDDEN_FROM_STUDENT = new Set([
  AdvisingWorkflowStatus.NOT_STARTED,
  AdvisingWorkflowStatus.DRAFT,
  AdvisingWorkflowStatus.REOPENED,
]);
const VIEW_ROLES = new Set([Role.ADVISOR, Role.COORDINATOR, Role.ADMINISTRATOR]);

const slotIdsOf = (entries) =>
  entries.flatMap((e) => SLOT_FIELDS.map((f) => e[f]).filter(Boolean).map(String));

const notFound = () => new AppError("No schedule is available for this student yet.", 404, "SCHEDULE_NOT_FOUND");

const releaseSlots = async (slotIds, session) => {
  if (slotIds.length === 0) return;
  await SlotGroup.updateMany({ _id: { $in: slotIds }, assignedCount: { $gt: 0 } }, { $inc: { assignedCount: -1 } }, { session });
};

/** Duplicate key or stale version: someone else changed the same schedule first. */
const isConflict = (err) => err?.code === 11000 || err?.name === "VersionError";

const conflict = () =>
  new AppError("This student's schedule was changed by someone else. Reload and try again.", 409, "SCHEDULE_CONFLICT");

/** The change is already saved, so a failed audit entry is logged but never turns it into an error. */
const audit = async (entry) => {
  try {
    await ActivityLog.create(entry);
  } catch (err) {
    console.error("ActivityLog write failed", err); // ponytail: no retry queue, add one if audit gaps matter
  }
};

/** Takes one seat in each slot; undoes everything and throws 409 if any slot is full. */
const takeSlots = async (slotIds, session) => {
  const taken = [];
  for (const id of slotIds) {
    const res = await SlotGroup.updateOne(
      { _id: id, $expr: { $lt: ["$assignedCount", "$maxCapacity"] } },
      { $inc: { assignedCount: 1 } },
      { session },
    );
    if (res.modifiedCount !== 1) {
      await releaseSlots(taken, session);
      throw new AppError(
        "One of the template's lecture, tutorial or lab groups is full, so the student cannot be assigned.",
        409,
        "SLOT_FULL",
      );
    }
    taken.push(id);
  }
};

/**
 * Assigns (or moves) a normal student to a published template by copying it, with its fixed
 * lecture, tutorial and lab slots, into their schedule for the current term.
 *
 * @param {{ _id: any, fullName: string, email: string, role: string }} actor - The coordinator.
 * @param {string} studentId
 * @param {string} templateId
 * @returns {Promise<import("mongoose").Document>} The student's schedule.
 */
const assignStudentToTemplate = async (actor, studentId, templateId) => {
  const result = await transaction(async (session) => {
  if (!mongoose.isValidObjectId(studentId)) {
    throw new AppError("Invalid student ID.", 400, "INVALID_STUDENT_ID");
  }
  const student = await User.findById(studentId).session(session);
  if (!student || student.role !== Role.STUDENT) {
    throw new AppError("Student not found.", 404, "STUDENT_NOT_FOUND");
  }
  if (!student.isActive) throw new AppError("This student's account is inactive.", 409, "STUDENT_INACTIVE");
  const { studentType, major, currentSemester } = student.studentProfile;
  if (studentType !== StudentType.NORMAL) {
    throw new AppError(
      "Only normal students are assigned to standard schedule groups. Advising students get a personal schedule.",
      400,
      "NOT_A_NORMAL_STUDENT",
    );
  }

  const term = await getCurrentTerm();
  if (!mongoose.isValidObjectId(templateId)) {
    throw new AppError("Invalid template ID.", 400, "INVALID_TEMPLATE_ID");
  }
  const template = await ScheduleTemplate.findOne({ _id: templateId, term: term._id }).session(session);
  if (!template) {
    throw new AppError("Schedule template not found in the current term.", 404, "TEMPLATE_NOT_FOUND");
  }
  if (template.publicationStatus !== "PUBLISHED") {
    throw new AppError("This schedule template is not published yet.", 409, "TEMPLATE_NOT_PUBLISHED");
  }
  const group = await GroupSchedule.findById(template.groupSchedule).session(session);
  if (!group) throw new AppError("The template's group schedule no longer exists.", 404, "GROUP_NOT_FOUND");
  if (group.major !== major || group.semester !== currentSemester) {
    throw new AppError(
      `This template is for ${group.major} semester ${group.semester}, but the student is in ${major} semester ${currentSemester}.`,
      409,
      "TEMPLATE_MISMATCH",
    );
  }
  const { groupNumber } = group;

  const existing = await Schedule.findOne({ student: student._id, term: term._id }).session(session);
  const tutorialNumber = parseTutorial(template.templateIdentifier);
  if (!tutorialNumber) throw new AppError("The template needs a valid tutorial number.", 409, "INVALID_TUTORIAL");
  const fromGroup = existing?.groupNumber ?? null;
  if (existing && String(existing.template) === String(template._id) &&
      (existing.tutorialNumber == null || existing.tutorialNumber === tutorialNumber) &&
      (existing.tutorialGroupNumber ?? existing.groupNumber) === groupNumber)
    return { schedule: existing };

  const oldSlots = existing ? slotIdsOf(existing.entries) : [];
  const newSlots = slotIdsOf(template.entries);
  const taken = newSlots.filter((id) => !oldSlots.includes(id));
  await takeSlots(taken, session);

  const schedule = existing ?? new Schedule({ student: student._id, term: term._id, createdBy: actor._id });
  schedule.set({
    scheduleType: ScheduleType.STANDARD,
    template: template._id,
    groupNumber,
    tutorialNumber,
    tutorialGroupNumber: groupNumber,
    entries: template.entries,
    reservedSlots: [...new Set(newSlots)],
    requestRevision: (schedule.requestRevision ?? 0) + 1,
    workflowStatus: "SCHEDULE_ASSIGNED",
    statusUpdatedAt: new Date(),
    updatedBy: actor._id,
  });
  try {
    await schedule.save({ session });
  } catch (err) {
    await releaseSlots(taken, session); // the seats were taken for a schedule that was never saved
    throw isConflict(err) ? conflict() : err;
  }
  await releaseSlots(oldSlots.filter((id) => !newSlots.includes(id)), session);
  await invalidateOpenRequests([student._id], undefined,
    "The coordinator changed this student's tutorial or finalized schedule.", session);

  return { schedule, audit: {
    actor: actor._id,
    actorSnapshot: { fullName: actor.fullName, email: actor.email, role: actor.role },
    action: "TEMPLATE_ASSIGNED",
    entityType: "schedules",
    entityId: schedule._id,
    student: student._id,
    term: term._id,
    details: { fromGroup, toGroup: groupNumber, tutorialNumber, template: template._id },
  } };
  });
  if (result.audit) await audit(result.audit);
  return result.schedule;
};

/**
 * Lays sessions out Saturday-Thursday and lists the days with no sessions.
 *
 * @param {{ day: string, startTime: string }[]} sessions
 * @returns {{ week: Record<string, any[]>, daysOff: string[] }}
 */
const buildWeek = (sessions) => {
  const week = Object.fromEntries(
    Object.values(Day)
      .filter((day) => day !== "FRIDAY" || sessions.some(s => s.day === "FRIDAY"))
      .map((day) => [day, []])
  );
  for (const s of sessions) {
    if (week[s.day]) week[s.day].push(s);
  }
  for (const day of Object.keys(week)) week[day].sort((a, b) => a.startTime.localeCompare(b.startTime));
  return { week, daysOff: Object.keys(week).filter((day) => week[day].length === 0) };
};

/**
 * Loads, in one query each, the slots and courses that any of the given entry
 * lists point to, so several schedules can be shown without a query per schedule.
 *
 * @param {Array<Array<{ course: any }>>} entryLists - One entries array per schedule or template.
 * @returns {Promise<{ slotById: Map<string, Object>, courseById: Map<string, Object> }>}
 */
const loadEntryLookups = async (entryLists) => {
  const entries = entryLists.flat();
  const [slots, courses] = await Promise.all([
    SlotGroup.find({ _id: { $in: slotIdsOf(entries) } }).lean(),
    Course.find({ _id: { $in: entries.map((e) => e.course) } })
      .select("code name lectureHours tutorialHours labHours")
      .lean(),
  ]);
  return {
    slotById: new Map(slots.map((s) => [String(s._id), s])),
    courseById: new Map(courses.map((c) => [String(c._id), c])),
  };
};

/**
 * The weekly view of a list of entries: each course with its lecture, tutorial
 * and lab slots (null when it has none), the Saturday-Thursday week and the
 * days off. Shared by a student's own schedule and the templates they could
 * swap into, so both look the same.
 *
 * @param {Array<Object>} entries - Schedule or template entries.
 * @param {{ slotById: Map<string, Object>, courseById: Map<string, Object> }} lookups - From loadEntryLookups.
 * @returns {{ courses: Object[], week: Record<string, Object[]>, daysOff: string[] }}
 */
const buildEntriesView = (entries, { slotById, courseById }) => {
  const sessions = [];
  // An entry whose course was deleted or re-created can't be shown. Skip it,
  // as the registered-courses list does, rather than failing the whole page.
  const shownEntries = entries.filter((entry) => courseById.has(String(entry.course)));
  const courseViews = shownEntries.map((entry) => {
    const course = courseById.get(String(entry.course));
    const view = {
      course: {
        id: course._id,
        code: course.code,
        name: course.name,
        creditHours: creditHoursOf(course),
      },
    };
    for (const field of SLOT_FIELDS) {
      const key = field.replace("Slot", "");
      const slot = entry[field] && slotById.get(String(entry[field]));
      view[key] = null;
      if (!slot) continue;
      view[key] = {
        courseCode: course.code,
        courseName: course.name,
        type: slot.type,
        groupNumber: slot.groupNumber,
        day: slot.day,
        startTime: slot.startTime,
        endTime: slot.endTime,
        room: slot.room,
      };
      sessions.push(view[key]);
    }
    return view;
  });

  return { courses: courseViews, ...buildWeek(sessions) };
};

/**
 * The student's bachelor project as this term's schedule shows it: the one taken this term, or one
 * saved for a later term (which doesn't change this schedule). A past one isn't shown.
 */
const bachelorProjectOf = async (schedule, student, term) => {
  if (schedule.scheduleType !== ScheduleType.ADVISING) return null;
  const owner = await User.findById(student._id).select("studentProfile.bachelorProject").lean();
  const project = owner?.studentProfile?.bachelorProject;
  const timing = project?.season ? projectTiming(project, term) : "PAST";
  if (timing === "PAST") return null;
  const { season, academicYear, addedAt } = project;
  return { season, academicYear, addedAt, isThisTerm: timing === "THIS_TERM" };
};

const toView = async (schedule, student, term) => {
  const [lookups, template, lockingPlan, calculated, bachelorProject] = await Promise.all([
    loadEntryLookups([schedule.entries]),
    // A normal student's template is their tutorial (e.g. "T2"); advising schedules have none.
    schedule.template
      ? ScheduleTemplate.findById(schedule.template).select("templateIdentifier").lean()
      : null,
    schedule.scheduleType === ScheduleType.ADVISING ? findLockingPlan(student._id) : null,
    calculateWorkflowStatuses([schedule]),
    bachelorProjectOf(schedule, student, term),
  ]);
  const { courses, week, daysOff } = buildEntriesView(schedule.entries, lookups);

  return {
    id: schedule._id,
    student: { id: student._id, fullName: student.fullName },
    term: schedule.term,
    scheduleType: schedule.scheduleType,
    workflowStatus: schedule.workflowStatus,
    // What staff are shown (Req 59): the stored status refined by a pending approval or payment
    // choice. The edit rules keep using `workflowStatus`.
    calculatedStatus: calculated.get(String(schedule._id))?.workflowStatus ?? schedule.workflowStatus,
    groupNumber: schedule.groupNumber ?? null,
    tutorialGroupNumber: await resolveTutorialGroupNumber(schedule) ?? null,
    tutorial: schedule.tutorialNumber != null ? String(schedule.tutorialNumber) : template?.templateIdentifier ?? null,
    courses,
    // The student's bachelor project (this term's, or one saved for later), or null (Req 60).
    bachelorProject,
    // Raw picks, so an advisor can edit the draft; entries carry no secrets.
    entries: schedule.entries.map((e) => ({
      offering: e.offering,
      // So the editor can name a drafted course whose offering is no longer listed.
      course: e.course ?? null,
      lectureSlot: e.lectureSlot ?? null,
      tutorialSlot: e.tutorialSlot ?? null,
      labSlot: e.labSlot ?? null,
      lectureSlot2: e.lectureSlot2 ?? null,
      tutorialSlot2: e.tutorialSlot2 ?? null,
      labSlot2: e.labSlot2 ?? null,
    })),
    // Slots this schedule already holds a seat in: the draft editor lets them
    // be re-picked even when full, since changing them back costs no seat.
    reservedSlots: (schedule.reservedSlots ?? []).map(String),
    // A submitted or accepted graduation plan fixes this term's courses: the
    // draft editor may change slots only (graduationPlanLock.service.js).
    graduationPlanLock: lockingPlan ? { status: lockingPlan.status } : null,
    // The student sees an advising schedule read-only once it is Ready for
    // Student Review; until it is processed, that state is the window for
    // pre-processing slot-change requests (whose request feature plugs in here).
    canRequestSlotChange:
      schedule.scheduleType === ScheduleType.ADVISING &&
      schedule.workflowStatus === AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW,
    week,
    daysOff,
  };
};

/**
 * Returns a student's current-term schedule as a weekly calendar. Students see only their own
 * (an advising student's only once it is ready for review); advisors, coordinators and
 * administrators see any.
 *
 * @param {{ _id: any, role: string }} viewer
 * @param {{ _id: any, fullName: string }} student
 */
const getScheduleView = async (viewer, student) => {
  const isStaff = VIEW_ROLES.has(viewer.role);
  if (!isStaff && String(viewer._id) !== String(student._id)) {
    throw new AppError("You do not have permission to access this resource.", 403, "FORBIDDEN");
  }

  const term = await getCurrentTerm();
  const schedule = await Schedule.findOne({ student: student._id, term: term._id });
  if (!schedule || (!isStaff && HIDDEN_FROM_STUDENT.has(schedule.workflowStatus))) throw notFound();

  return toView(schedule, student, term);
};

const getStudentScheduleView = async (viewer, studentId) => {
  if (!mongoose.isValidObjectId(studentId)) {
    throw new AppError("Invalid student ID.", 400, "INVALID_STUDENT_ID");
  }
  const student = await User.findById(studentId).select("_id fullName role");
  if (!student || student.role !== Role.STUDENT) {
    throw new AppError("Student not found.", 404, "STUDENT_NOT_FOUND");
  }
  return getScheduleView(viewer, student);
};

const DRAFT_EDITABLE = new Set([AdvisingWorkflowStatus.DRAFT, AdvisingWorkflowStatus.REOPENED]);

/**
 * Finds what stops a draft from being completed: no courses, a required lecture/tutorial/lab
 * slot left unassigned (a course requires every slot type its offering has), or a time clash.
 *
 * @returns {Promise<string | null>} The first problem found, or null when the draft is complete.
 */
const findDraftProblem = async (schedule) => {
  if (schedule.entries.length === 0) return "The draft has no courses.";

  const offered = await SlotGroup.find({ offering: { $in: schedule.entries.map((e) => e.offering) } })
    .select("offering type day startTime endTime")
    .lean();
  const assigned = new Set(slotIdsOf(schedule.entries));

  for (const entry of schedule.entries) {
    const types = new Set(offered.filter((s) => String(s.offering) === String(entry.offering)).map((s) => s.type));
    for (const field of PRIMARY_SLOT_FIELDS) {
      const type = field.replace("Slot", "").toUpperCase();
      if (types.has(type) && !entry[field]) return `A course is missing its ${type.toLowerCase()} slot.`;
    }
  }

  const clash = findClash(offered.filter((s) => assigned.has(String(s._id))));
  return clash ? `Two slots overlap on ${clash[0].day}.` : null;
};

/**
 * Marks a student's advising draft Ready for Student Review, which makes it visible to the student.
 * Only a complete, clash-free draft can be marked.
 *
 * @param {Object} actor - The advisor or coordinator marking it.
 * @param {string} studentId
 */
const markReadyForStudentReview = async (actor, studentId) => {
  if (!mongoose.isValidObjectId(studentId)) {
    throw new AppError("Invalid student ID.", 400, "INVALID_STUDENT_ID");
  }
  const term = await getCurrentTerm();
  const schedule = await Schedule.findOne({ student: studentId, term: term._id });
  if (!schedule || schedule.scheduleType !== ScheduleType.ADVISING) throw notFound();
  if (!DRAFT_EDITABLE.has(schedule.workflowStatus)) {
    throw new AppError("Only a draft can be marked ready for student review.", 409, "INVALID_WORKFLOW_STATE");
  }

  const problem = await findDraftProblem(schedule);
  if (problem) throw new AppError(problem, 400, "DRAFT_INCOMPLETE");

  const changes = {
    workflowStatus: AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW,
    // updateOne skips the model's pre-validate hook, so the status timestamp is set here.
    statusUpdatedAt: new Date(),
    readyForReviewAt: new Date(),
    readyForReviewBy: actor._id,
    updatedBy: actor._id,
  };
  // Only moves the status we validated, so a concurrent change makes this a 409 instead of an overwrite.
  const res = await Schedule.updateOne({ _id: schedule._id, workflowStatus: schedule.workflowStatus }, { $set: changes });
  if (res.modifiedCount !== 1) throw conflict();
  schedule.set(changes);

  await audit({
    actor: actor._id,
    actorSnapshot: { fullName: actor.fullName, email: actor.email, role: actor.role },
    action: "WORKFLOW_STATUS_CHANGED",
    entityType: "schedules",
    entityId: schedule._id,
    student: schedule.student,
    term: term._id,
    details: { to: AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW },
  });

  return schedule;
};

module.exports = {
  saveDraftSchedule: (...args) => require("./advisingLifecycle.service").saveDraft(...args),
  assignStudentToTemplate,
  getScheduleView,
  getStudentScheduleView,
  markReadyForStudentReview: (actor, studentId) => require("./advisingLifecycle.service").change(actor, studentId, "ready"),
  buildWeek,
  loadEntryLookups,
  buildEntriesView,
};
