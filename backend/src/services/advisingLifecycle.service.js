const M = require("../models");
const E = require("../models/enums");
const R = require("./extraHoursRules.service");
const { getCurrentTerm } = require("../utils/term");
const { assertCoursesUnchanged, dropDraftPlanOnReopen } = require("./graduationPlanLock.service");
const { notifyStudent } = require("./notification.service");
const { countPendingForSchedule } = require("./slotChange.service");
const {
  bachelorCourseIssues,
  projectInTerm,
} = require("../utils/bachelorProject");
const { getBachelorEligibility } = require("./bachelorEligibility.service");
const load = async (actor, studentId, session) => {
  await R.assertStaff(actor, session);
  const student = await R.studentFor(studentId, session);
  R.assertAssignedAdvisor(actor, student);
  const current = await getCurrentTerm();
  const term = await R.termFor(current._id, session);
  const schedule = await M.Schedule.findOne({
    student: studentId,
    term: term._id,
    scheduleType: E.ScheduleType.ADVISING,
  }).session(session);
  if (!schedule) R.fail("Draft schedule not found.", "SCHEDULE_NOT_FOUND", 404);
  return { student, term, schedule };
};
const MAX_HOURS = 34;
const C = R.IssueCategory;
/**
 * Pre-processing slot-change requests (SchemaPlan.md section 7.1): the schedule's PENDING ones
 * block processing until an Advisor or Coordinator approves or rejects them
 * (slotChange.service.js). New requests must go through `assertSlotChangeRequestAllowed` below.
 */
const pendingSlotChangeRequests = (schedule, session) =>
  countPendingForSchedule(schedule, session);
/**
 * The only window for a pre-processing slot-change request: an advising
 * schedule that is Ready for Student Review. Once processed (finalized), or
 * while still a draft, a new request is refused. For the slot-change request
 * feature to call before storing a request.
 */
const assertSlotChangeRequestAllowed = (schedule) => {
  if (
    schedule?.scheduleType !== E.ScheduleType.ADVISING ||
    schedule.workflowStatus !== E.AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW
  )
    R.fail(
      schedule?.workflowStatus === E.AdvisingWorkflowStatus.PROCESSED
        ? "This schedule has been processed and is final; slot-change requests are closed."
        : "Slot changes can only be requested while the schedule is Ready for Student Review.",
      "SLOT_CHANGE_CLOSED",
    );
};
/**
 * Every validation issue of a schedule, without stopping at the first:
 * entry checks (offerings, prerequisites, slots, capacity, clashes and, when
 * `complete`, required slots and mandatory courses), then credit hours and
 * extra-hours requests. `validate` throws the first of these, so what this
 * lists is exactly what blocks saving or processing.
 */
const inspect = async ({ student, term, schedule }, session, complete = true) => {
  const checked = await R.inspectEntries(
    student,
    term,
    schedule.entries,
    session,
    complete,
    schedule.reservedSlots,
    { allowEmpty: R.hasBachelorProject(student, term) },
  );
  const issues = [...checked.issues];
  const add = (category, code, message, course, steps) =>
    issues.push({
      category,
      code,
      message,
      ...(course ? { course } : {}),
      ...(steps ? { steps } : {}),
    });
  const active = await R.activeRequests(schedule, session);
  // Only settled, still-approved requests increase usable hours.
  const extra = active.reduce((n, r) => n + r.requestedHours, 0);
  let allowed = null;
  let probation = false;
  try {
    ({ standard: allowed, probation } = R.allowance(student.studentProfile));
  } catch (err) {
    if (err.code !== "ALLOWANCE_UNDEFINED") throw err;
    add(C.CREDIT_HOURS, err.code, err.message);
  }
  // With a bachelor project every other course is extra hours (Req 60): the project takes the
  // whole allowance, so only settled extra-hours requests make hours usable.
  const withProject = R.hasBachelorProject(student, term);
  allowed = R.allowanceWithProject(allowed, student, term);
  const limit = allowed === null ? null : Math.min(MAX_HOURS, allowed + extra);
  if (limit !== null && checked.totalHours > limit) {
    const total = checked.totalHours;
    // Hours above what the student is allowed, and how many of those no settled request covers yet.
    const extraInDraft = total - allowed;
    const uncovered = total - limit;
    const hours = (n) => `${n} credit hour${n === 1 ? "" : "s"}`;
    let message;
    let steps;
    if (probation) {
      message = withProject
        ? "With the bachelor project every other course is extra hours, and this student is on probation and can't request extra hours. Remove the courses from the draft to proceed."
        : `This student is on probation and can't request extra hours: the draft has ${hours(total)}, over the ${allowed} allowed. Remove courses from the draft to proceed.`;
    } else if (total > MAX_HOURS) {
      message = `The draft has ${hours(total)}, over the ${MAX_HOURS}-hour maximum, so the extra hours can't be requested. Remove courses from the draft to proceed.`;
    } else {
      message =
        `${withProject ? "With the bachelor project every other course is extra hours. " : ""}` +
        `The draft has ${extraInDraft} extra credit hour${extraInDraft === 1 ? "" : "s"} (${total} in total, ${allowed} allowed${extra ? `; ${extra} already approved and settled` : ""}). ` +
        `${uncovered} still need approval.`;
      steps = [
        "The advisor requests the extra hours",
        "The coordinator approves the request",
        "The student pays or adds the amount to the next installment",
        "Then the schedule can be marked Ready for Student Review",
      ];
    }
    add(C.CREDIT_HOURS, "HOUR_LIMIT", message, undefined, steps);
  }
  if (withProject) {
    for (const issue of bachelorCourseIssues(checked.courses))
      add(C.BACHELOR_PROJECT, issue.code, issue.message);
    // Eligibility can change after the project was added (a grade is corrected, a course is
    // removed from the catalogue), so it is checked again before the schedule moves on.
    const eligibility = await getBachelorEligibility(student);
    if (!eligibility.isEligible)
      add(
        C.BACHELOR_PROJECT,
        "BACHELOR_NOT_ELIGIBLE",
        `The student is no longer eligible for the bachelor project. ${eligibility.reasons.join(" ")} Fix that, or remove the project.`,
      );
  }
  for (const request of active)
    for (const entry of request.entries) {
      if (
        !schedule.entries.some((e) => String(e.course) === String(entry.course))
      ) {
        const code = request.items.find(
          (i) => String(i.course) === String(entry.course),
        )?.code;
        add(
          C.EXTRA_HOURS,
          "EXTRA_HOURS_COURSE_REMOVED",
          `${code ?? "A paid extra-hours course"} was removed from the schedule; cancel or refund its extra-hours request first.`,
          code,
        );
      }
    }
  if (complete) {
    // A required approval or payment choice still unresolved blocks processing.
    const open = await M.ExtraHoursRequest.findOne({
      schedule: schedule._id,
      open: true,
    }).session(session);
    if (open)
      add(
        C.EXTRA_HOURS,
        "PENDING_REQUEST",
        open.decision === E.ExtraHoursDecision.PENDING
          ? "An extra-hours request is waiting for coordinator approval."
          : open.settlementStatus === E.SettlementStatus.PROCESSING
            ? "The student's extra-hours payment is still in progress."
            : "An approved extra-hours request is waiting for the student's payment choice.",
      );
    const slotChanges = await pendingSlotChangeRequests(schedule, session);
    if (slotChanges > 0)
      add(
        C.SLOT_CHANGE_REQUESTS,
        "SLOT_CHANGE_PENDING",
        `${slotChanges} slot-change ${slotChanges === 1 ? "request is" : "requests are"} still pending; approve or reject ${slotChanges === 1 ? "it" : "them"} first.`,
      );
  }
  return {
    ...checked,
    issues,
    hours: { total: checked.totalHours, allowed, extra, limit },
  };
};
/** Throws the first issue not in `allowed`: none are allowed for ready/process. */
const validate = async (context, session, complete = true, allowed) => {
  const checked = await inspect(context, session, complete);
  const blocking = R.firstBlocking(checked.issues, allowed);
  if (blocking) R.fail(blocking.message, blocking.code);
  return checked;
};
/** ", with your bachelor project in Spring" when it is taken this term, so the student hears of it. */
const projectNote = (project) =>
  project
    ? `, with your bachelor project in ${project.season === E.BachelorProjectSeason.WINTER ? "Winter" : "Spring"}`
    : "";
const log = async (actor, schedule, action, note, session, project) =>
  M.ActivityLog.create(
    [
      {
        actor: actor._id,
        actorSnapshot: {
          fullName: actor.fullName,
          email: actor.email,
          role: actor.role,
        },
        action,
        entityType: "schedules",
        entityId: schedule._id,
        student: schedule.student,
        term: schedule.term,
        details: {
          note,
          ...(action === "SCHEDULE_PROCESS" || action === "SCHEDULE_REOPEN"
            ? {
                scheduleVersion: schedule.processingVersion,
                // Recorded with the processed schedule: the project has no course to enroll in.
                ...(project ? { bachelorProject: project.season } : {}),
              }
            : {}),
        },
      },
    ],
    { session },
  );
const processCount = (schedule, session) =>
  M.ActivityLog.countDocuments({
    entityId: schedule._id,
    action: "SCHEDULE_PROCESS",
  }).session(session);
const change = (actor, studentId, action, note) =>
  R.transaction(async (session) => {
    const context = await load(actor, studentId, session);
    const { schedule } = context;
    if (action === "reopen") {
      if (schedule.workflowStatus !== E.AdvisingWorkflowStatus.PROCESSED)
        R.fail("Only a processed advising schedule can be reopened.");
      if (!note?.trim())
        R.fail("A reopening reason is required.", "VALIDATION_ERROR", 400);
      schedule.processingVersion = Math.max(
        schedule.processingVersion || 0,
        await processCount(schedule, session),
      );
      // Drafts hold their seats, so the reopened draft keeps the seats the
      // processed schedule held; editing it then adjusts them (syncSeats).
      // Legacy processed schedules predate reservedSlots: their entries held the seats.
      if (!schedule.reservedSlots.length)
        schedule.reservedSlots = R.ids(schedule.entries);
      await M.CourseEnrollment.deleteMany(
        {
          student: schedule.student,
          term: schedule.term,
          status: E.EnrollmentStatus.IN_PROGRESS,
        },
        { session },
      );
      // A draft graduation plan was built on this term's courses, which may now
      // change, so it goes. A submitted or accepted plan stays and limits the
      // reopened schedule to slot changes (graduationPlanLock.service.js).
      await dropDraftPlanOnReopen(schedule.student, session);
      schedule.workflowStatus = E.AdvisingWorkflowStatus.DRAFT;
      schedule.processedAt = undefined;
      schedule.processedBy = undefined;
      schedule.readyForReviewAt = undefined;
      schedule.readyForReviewBy = undefined;
    } else {
      const allowed =
        action === "ready"
          ? [E.AdvisingWorkflowStatus.DRAFT, E.AdvisingWorkflowStatus.REOPENED]
          : [E.AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW];
      if (!allowed.includes(schedule.workflowStatus))
        R.fail(
          "Schedule is not in the required workflow state.",
          "INVALID_WORKFLOW_STATE",
        );
      const checked = await validate(context, session);
      if (action === "ready") {
        schedule.workflowStatus =
          E.AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW;
        schedule.readyForReviewAt = new Date();
        schedule.readyForReviewBy = actor._id;
      } else {
        schedule.processingVersion =
          Math.max(
            schedule.processingVersion || 0,
            await processCount(schedule, session),
          ) + 1;
        // Saved drafts already hold their seats; this covers drafts saved
        // before drafts held seats, and is a no-op otherwise.
        await R.syncSeats(schedule, schedule.entries, session);
        for (const course of checked.courses)
          await M.CourseEnrollment.updateOne(
            {
              student: schedule.student,
              term: schedule.term,
              course: course._id,
            },
            {
              $setOnInsert: {
                status: E.EnrollmentStatus.IN_PROGRESS,
                creditHours: R.hours(course),
                results: [],
              },
            },
            { upsert: true, session },
          );
        schedule.workflowStatus = E.AdvisingWorkflowStatus.PROCESSED;
        schedule.processedAt = new Date();
        schedule.processedBy = actor._id;
      }
    }
    await R.fence(schedule, actor, session);
    // The bachelor project, when this is the term the student takes it in.
    const project = projectInTerm(context.student, context.term);
    await log(
      actor,
      schedule,
      `SCHEDULE_${action.toUpperCase()}`,
      note,
      session,
      project,
    );
    if (action === "ready") {
      await notifyStudent({
        studentId: context.student._id,
        studentType: context.student.studentProfile?.studentType,
        type: E.NotificationType.ADVISING_SCHEDULE_READY_FOR_REVIEW,
        title: "Advising schedule ready for review",
        message: `Your advising schedule has been marked Ready for Student Review${projectNote(project)}. You can review your assigned slots or request a slot change before processing.`,
        related: { model: E.RelatedModel.SCHEDULE, id: schedule._id },
        session,
      });
    } else if (action === "process") {
      await notifyStudent({
        studentId: context.student._id,
        studentType: context.student.studentProfile?.studentType,
        type: E.NotificationType.SCHEDULE_PROCESSED,
        title: "Advising schedule processed",
        message: `Your advising schedule for the current term has been processed and finalized${projectNote(project)}.`,
        related: { model: E.RelatedModel.SCHEDULE, id: schedule._id },
        session,
      });
    } else if (action === "reopen") {
      await notifyStudent({
        studentId: context.student._id,
        studentType: context.student.studentProfile?.studentType,
        type: E.NotificationType.SCHEDULE_REOPENED,
        title: "Advising schedule reopened",
        message: `Your processed advising schedule has been reopened for updates${note ? `: ${note.trim()}` : "."}`,
        related: { model: E.RelatedModel.SCHEDULE, id: schedule._id },
        session,
      });
    }
    return schedule;
  });
const saveDraft = (actor, studentId, entries) =>
  R.transaction(async (session) => {
    await R.assertStaff(actor, session);
    const student = await R.studentFor(studentId, session);
    R.assertAssignedAdvisor(actor, student);
    const current = await getCurrentTerm();
    const term = await R.termFor(current._id, session);
    let schedule = await M.Schedule.findOne({
      student: studentId,
      term: term._id,
    }).session(session);
    if (
      schedule &&
      (schedule.scheduleType !== E.ScheduleType.ADVISING ||
        ![
          E.AdvisingWorkflowStatus.NOT_STARTED,
          E.AdvisingWorkflowStatus.DRAFT,
          E.AdvisingWorkflowStatus.REOPENED,
        ].includes(schedule.workflowStatus))
    )
      R.fail("Only drafts can be edited.", "INVALID_WORKFLOW_STATE");
    schedule ||= new M.Schedule({
      student: studentId,
      term: term._id,
      scheduleType: E.ScheduleType.ADVISING,
      createdBy: actor._id,
    });
    if (
      await M.ExtraHoursRequest.exists({
        schedule: schedule._id,
        settlementStatus: E.SettlementStatus.PROCESSING,
      }).session(session)
    ) {
      R.fail(
        "Finish or cancel the active gateway checkout before editing the draft.",
        "PAYMENT_IN_PROGRESS",
      );
    }
    const checked = await R.validateEntries(
      student,
      term,
      entries,
      session,
      false,
      schedule.reservedSlots,
      // A draft may be saved unfinished: missing mandatory courses or slots,
      // unpublished offerings and too many credit hours are reported by
      // validation and block marking it ready, not saving.
      R.DRAFT_SAVE_ALLOWED,
    );
    // A submitted or accepted graduation plan fixes this term's courses.
    await assertCoursesUnchanged(studentId, schedule.entries, checked.entries, session);
    schedule.entries = checked.entries;
    schedule.workflowStatus = E.AdvisingWorkflowStatus.DRAFT;
    await validate(
      { student, term, schedule },
      session,
      false,
      R.DRAFT_SAVE_ALLOWED,
    );
    // Assigning a slot takes its seat now, atomically; dropping one frees it.
    await R.syncSeats(schedule, schedule.entries, session);
    await R.fence(schedule, actor, session);
    await log(actor, schedule, "DRAFT_SCHEDULE_SAVED", undefined, session);
    return schedule;
  });
const CATEGORY_ORDER = Object.values(C);
/**
 * GET /api/extra-hours/students/:studentId/validation: every issue that would
 * block processing the student's current advising schedule, grouped by
 * category order (stable within a category). Read-only.
 */
const issues = async (actor, studentId) => {
  const context = await load(actor, studentId);
  const checked = await inspect(context);
  const ordered = checked.issues
    .map((issue, index) => ({ issue, index }))
    .sort(
      (a, b) =>
        CATEGORY_ORDER.indexOf(a.issue.category) -
          CATEGORY_ORDER.indexOf(b.issue.category) || a.index - b.index,
    )
    .map(({ issue }) => issue);
  return {
    valid: ordered.length === 0,
    workflowStatus: context.schedule.workflowStatus,
    issues: ordered,
    hours: checked.hours,
  };
};
module.exports = {
  change,
  saveDraft,
  issues,
  assertSlotChangeRequestAllowed,
};
