const M = require("../models");
const E = require("../models/enums");
const R = require("./extraHoursRules.service");
const { getCurrentTerm } = require("../utils/term");
const load = async (actor, studentId, session) => {
  await R.assertStaff(actor, session);
  const student = await R.studentFor(studentId, session);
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
const validate = async (
  { student, term, schedule },
  session,
  complete = true,
) => {
  const checked = await R.validateEntries(
    student,
    term,
    schedule.entries,
    session,
    complete,
    schedule.reservedSlots,
  );
  const active = await R.activeRequests(schedule, session);
  const { standard } = R.allowance(student.studentProfile);
  // Only settled, still-approved requests increase usable hours.
  const extra = active.reduce((n, r) => n + r.requestedHours, 0);
  if (checked.totalHours > Math.min(34, standard + extra))
    R.fail("The schedule exceeds its settled hour allowance.", "HOUR_LIMIT");
  for (const request of active)
    for (const entry of request.entries) {
      if (
        !schedule.entries.some((e) => String(e.course) === String(entry.course))
      )
        R.fail("Cancel/refund the paid request before removing its courses.");
    }
  if (
    complete &&
    (await M.ExtraHoursRequest.exists({
      schedule: schedule._id,
      open: true,
    }).session(session))
  )
    R.fail(
      "An extra-hours approval or payment choice is unresolved.",
      "PENDING_REQUEST",
    );
  return checked;
};
const log = async (actor, schedule, action, note, session) =>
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
        details: { note },
      },
    ],
    { session },
  );
const change = (actor, studentId, action, note) =>
  R.transaction(async (session) => {
    const context = await load(actor, studentId, session);
    const { schedule } = context;
    if (action === "reopen") {
      if (schedule.workflowStatus !== E.AdvisingWorkflowStatus.PROCESSED)
        R.fail("Only a processed advising schedule can be reopened.");
      if (!note?.trim())
        R.fail("A reopening reason is required.", "VALIDATION_ERROR", 400);
      // Legacy processed schedules predate reservedSlots: their entries held the seats.
      const held = schedule.reservedSlots.length
        ? schedule.reservedSlots
        : R.ids(schedule.entries);
      for (const id of held) {
        const result = await M.SlotGroup.updateOne(
          { _id: id, assignedCount: { $gt: 0 } },
          { $inc: { assignedCount: -1 } },
          { session },
        );
        if (result.modifiedCount !== 1)
          R.fail(
            "Seat counts need reconciliation before reopening.",
            "CAPACITY_INCONSISTENT",
          );
      }
      await M.CourseEnrollment.deleteMany(
        {
          student: schedule.student,
          term: schedule.term,
          status: E.EnrollmentStatus.IN_PROGRESS,
        },
        { session },
      );
      schedule.reservedSlots = [];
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
        for (const id of R.ids(schedule.entries).filter(
          (id) => !schedule.reservedSlots.map(String).includes(id),
        )) {
          const result = await M.SlotGroup.updateOne(
            { _id: id, $expr: { $lt: ["$assignedCount", "$maxCapacity"] } },
            { $inc: { assignedCount: 1 } },
            { session },
          );
          if (result.modifiedCount !== 1)
            R.fail("A selected slot is full.", "SLOT_FULL");
        }
        schedule.reservedSlots = R.ids(schedule.entries);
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
    await log(
      actor,
      schedule,
      `SCHEDULE_${action.toUpperCase()}`,
      note,
      session,
    );
    return schedule;
  });
const saveDraft = (actor, studentId, entries) =>
  R.transaction(async (session) => {
    await R.assertStaff(actor, session);
    const student = await R.studentFor(studentId, session);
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
    );
    schedule.entries = checked.entries;
    schedule.workflowStatus = E.AdvisingWorkflowStatus.DRAFT;
    await validate({ student, term, schedule }, session, false);
    await R.fence(schedule, actor, session);
    await log(actor, schedule, "DRAFT_SCHEDULE_SAVED", undefined, session);
    return schedule;
  });
const issues = async (actor, studentId) => {
  const context = await load(actor, studentId);
  try {
    const checked = await validate(context);
    return { valid: true, issues: [], totalHours: checked.totalHours };
  } catch (err) {
    if (!err.statusCode) throw err;
    return { valid: false, issues: [{ code: err.code, message: err.message }] };
  }
};
module.exports = { change, saveDraft, issues };
