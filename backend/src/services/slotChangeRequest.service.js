const M = require("../models");
const E = require("../models/enums");
const AppError = require("../utils/AppError");
const transaction = require("../utils/transaction");
const { SLOT_FIELDS, findClash } = require("./scheduleEntry.service");
const R = require("./extraHoursRules.service");
const fail = (message, code = "CHANGE_REQUEST_INVALID", status = 409) => {
  throw new AppError(message, status, code);
};
/** Workflow states in which a student may file (another) slot-change request. */
const REQUESTABLE = [
  E.AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW,
  E.AdvisingWorkflowStatus.CHANGE_REQUEST_PENDING,
];
const advising = (actor) => {
  if (
    actor.role !== E.Role.STUDENT ||
    actor.studentProfile?.studentType !== E.StudentType.ADVISING
  )
    fail("Only advising students can request a slot change.", "FORBIDDEN", 403);
};
const termFor = async (session, required = true) => {
  const term = await M.AcademicTerm.findOne({ termStart: { $lte: new Date() } })
    .sort({ termStart: -1 })
    .session(session);
  if (!term && required)
    fail("No academic term is currently active.", "NO_ACTIVE_TERM", 404);
  return term;
};
const fence = async (schedule, actor, session) => {
  schedule.requestRevision += 1;
  schedule.updatedBy = actor._id;
  await schedule.save({ session });
};
// The student schedule review endpoints must enforce the same advisor scope as
// the staff request list introduced in main.
const assertAdvisorStudent = async (actor, studentId, session) => {
  if (actor.role !== E.Role.ADVISOR) return;
  const student = await M.User.findById(studentId).session(session);
  const assigned = student?.studentProfile?.advisorHistory?.some(
    entry => !entry.endedAt && String(entry.advisor) === String(actor._id),
  );
  if (!assigned) fail("Change request not found.", "NOT_FOUND", 404);
};
const create = async (actor, body) => {
  advising(actor);
  return transaction(async (session) => {
    const term = await termFor(session);
    const schedule = await M.Schedule.findOne({
      student: actor._id,
      term: term._id,
      scheduleType: "ADVISING",
    }).session(session);
    // A student may file several requests: further ones are accepted while
    // earlier ones are still pending.
    if (
      !schedule ||
      !REQUESTABLE.includes(schedule.workflowStatus) ||
      schedule.processedAt
    )
      fail(
        "The schedule must be Ready for Student Review.",
        "INVALID_WORKFLOW_STATE",
      );
    if (new Date() >= term.advisingDeadline)
      fail("The advising deadline has passed.", "ADVISING_CLOSED");
    const entry = schedule.entries.find(
      (e) => String(e.course) === String(body.courseId),
    );
    const field =
      entry &&
      SLOT_FIELDS.find(
        ([f, type]) =>
          type === body.componentType &&
          String(entry[f]) === String(body.currentSlotId),
      )?.[0];
    if (!field)
      fail(
        "Select a currently assigned slot of this course and component.",
        "INVALID_CURRENT_SLOT",
        400,
      );
    const slot = await M.SlotGroup.findOne({
      _id: body.currentSlotId,
      offering: entry.offering,
      term: term._id,
      type: body.componentType,
    }).session(session);
    if (!slot)
      fail("The assigned slot is no longer available.", "INVALID_CURRENT_SLOT");
    if (
      await M.SlotChangeRequest.exists({
        schedule: schedule._id,
        currentSlot: slot._id,
        status: "PENDING",
      }).session(session)
    )
      fail(
        "You already have a pending request for this slot.",
        "DUPLICATE_REQUEST",
      );
    let requested = null;
    if (body.requestedSlotId) {
      requested = await M.SlotGroup.findOne({
        _id: body.requestedSlotId,
        offering: entry.offering,
        term: term._id,
        type: body.componentType,
      }).session(session);
      if (!requested || String(requested._id) === String(slot._id))
        fail(
          "Choose a different slot of the same course and component.",
          "INVALID_REQUESTED_SLOT",
          400,
        );
    }
    if (new Date() >= term.advisingDeadline)
      fail("The advising deadline has passed.", "ADVISING_CLOSED");
    const [request] = await M.SlotChangeRequest.create(
      [
        {
          student: actor._id,
          term: term._id,
          schedule: schedule._id,
          course: entry.course,
          offering: entry.offering,
          componentType: body.componentType,
          slotField: field,
          currentSlot: slot._id,
          requestedSlot: requested?._id,
          preferenceNote: body.preferenceNote ?? "",
        },
      ],
      { session },
    );
    // The schedule stays unchanged until staff approves a replacement. This state
    // also blocks processing while the student's request is unresolved.
    schedule.workflowStatus = E.AdvisingWorkflowStatus.CHANGE_REQUEST_PENDING;
    await fence(schedule, actor, session);
    return request;
  });
};
const loadPending = async (id, session) => {
  const request = await M.SlotChangeRequest.findById(id).session(session);
  if (!request) fail("Change request not found.", "NOT_FOUND", 404);
  if (request.status !== "PENDING")
    fail("Only pending requests can be changed.", "REQUEST_NOT_PENDING");
  const schedule = await M.Schedule.findById(request.schedule).session(session);
  if (
    !schedule ||
    schedule.scheduleType !== "ADVISING" ||
    ![E.AdvisingWorkflowStatus.CHANGE_REQUEST_PENDING,
      E.AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW].includes(schedule.workflowStatus) ||
    schedule.processedAt
  )
    fail(
      "The schedule is no longer awaiting this request.",
      "INVALID_WORKFLOW_STATE",
    );
  const entry = schedule.entries.find(
    (e) => String(e.course) === String(request.course),
  );
  request.slotField ??= entry && SLOT_FIELDS.find(
    ([field, type]) => type === request.componentType && String(entry[field]) === String(request.currentSlot),
  )?.[0];
  if (
    !entry ||
    String(entry[request.slotField]) !== String(request.currentSlot)
  )
    fail("The assigned slot has changed.", "SCHEDULE_CONFLICT");
  return { request, schedule, entry };
};
const withdraw = async (actor, id) => {
  advising(actor);
  return transaction(async (session) => {
    const request = await M.SlotChangeRequest.findOne({
      _id: id,
      student: actor._id,
    }).session(session);
    if (!request) fail("Change request not found.", "NOT_FOUND", 404);
    if (request.status !== "PENDING")
      fail("Only pending requests can be withdrawn.", "REQUEST_NOT_PENDING");
    const schedule = await M.Schedule.findById(request.schedule).session(
      session,
    );
    request.status = "WITHDRAWN";
    await request.save({ session });
    // Withdrawing a pending record must also work after its old schedule has
    // changed or disappeared. Only release the matching pending workflow;
    // never revert a schedule that has already progressed or been processed.
    if (
      schedule &&
      String(schedule.student) === String(actor._id) &&
      schedule.scheduleType === E.ScheduleType.ADVISING &&
      schedule.workflowStatus ===
        E.AdvisingWorkflowStatus.CHANGE_REQUEST_PENDING &&
      !schedule.processedAt &&
      !(await M.SlotChangeRequest.exists({ schedule: schedule._id, status: "PENDING" }).session(session))
    ) {
      schedule.workflowStatus =
        E.AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW;
      await fence(schedule, actor, session);
    }
    return request;
  });
};
const decide = async (actor, id, body) =>
  transaction(async (session) => {
    await R.assertStaff(actor, session);
    const { request, schedule, entry } = await loadPending(id, session);
    await assertAdvisorStudent(actor, request.student, session);
    if (!["APPROVED", "REJECTED"].includes(body.status))
      fail("Choose Approved or Rejected.", "VALIDATION_ERROR", 400);
    if (body.status === "APPROVED") {
      const replacement = await M.SlotGroup.findOne({
        _id: body.replacementSlotId,
        term: request.term,
        offering: request.offering,
        type: request.componentType,
      }).session(session);
      const offering = await M.CourseOffering.findOne({
        _id: request.offering,
        publicationStatus: "PUBLISHED",
      }).session(session);
      if (
        !replacement ||
        !offering ||
        String(replacement._id) === String(request.currentSlot)
      )
        fail(
          "Select a different published slot of this offering and component.",
          "INVALID_REPLACEMENT",
          400,
        );
      if (replacement.assignedCount >= replacement.maxCapacity)
        fail("The replacement slot is full.", "SLOT_FULL");
      entry[request.slotField] = replacement._id;
      const allIds = [
        ...new Set(
          schedule.entries.flatMap((e) =>
            SLOT_FIELDS.map(([f]) => e[f])
              .filter(Boolean)
              .map(String),
          ),
        ),
      ];
      const allSlots = await M.SlotGroup.find({ _id: { $in: allIds } })
        .session(session)
        .lean();
      if (findClash(allSlots))
        fail(
          "The replacement conflicts with the current schedule.",
          "SCHEDULE_CLASH",
        );
      // Paid extra-hours slots may already hold a seat while awaiting processing.
      if (
        schedule.reservedSlots.some(
          (id) => String(id) === String(request.currentSlot),
        )
      ) {
        const taken = await M.SlotGroup.updateOne(
          {
            _id: replacement._id,
            $expr: { $lt: ["$assignedCount", "$maxCapacity"] },
          },
          { $inc: { assignedCount: 1 } },
          { session },
        );
        const released = await M.SlotGroup.updateOne(
          { _id: request.currentSlot, assignedCount: { $gt: 0 } },
          { $inc: { assignedCount: -1 } },
          { session },
        );
        if (taken.modifiedCount !== 1 || released.modifiedCount !== 1)
          fail("Seat counts changed. Refresh and retry.", "CAPACITY_CONFLICT");
        schedule.reservedSlots = schedule.reservedSlots.map((id) =>
          String(id) === String(request.currentSlot) ? replacement._id : id,
        );
      }
      request.replacementSlot = replacement._id;
    }
    request.status = body.status;
    request.response = body.response;
    request.respondedBy = actor._id;
    request.respondedAt = new Date();
    await request.save({ session });
    schedule.workflowStatus = await M.SlotChangeRequest.exists({ schedule: schedule._id, status: "PENDING" }).session(session)
      ? E.AdvisingWorkflowStatus.CHANGE_REQUEST_PENDING
      : E.AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW;
    await fence(schedule, actor, session);
    return request;
  });
const list = async (actor, studentId = actor._id) => {
  if (actor.role === E.Role.STUDENT) {
    advising(actor);
    if (String(studentId) !== String(actor._id))
      fail("Access denied.", "FORBIDDEN", 403);
  } else {
    await R.assertStaff(actor);
    await assertAdvisorStudent(actor, studentId);
  }
  const term = await termFor(undefined, false);
  const schedule =
    term &&
    (await M.Schedule.findOne({
      student: studentId,
      term: term._id,
      scheduleType: "ADVISING",
    }));
  const requests = await M.SlotChangeRequest.find({ student: studentId })
    .sort({ createdAt: -1 })
    .populate("course", "code name")
    .populate("currentSlot replacementSlot requestedSlot");
  // Every slot of the schedule's offerings, so the student can name the slot
  // they would like to change to.
  const offeringIds = (schedule?.entries ?? [])
    .map((e) => e.offering)
    .filter(Boolean);
  const slots = offeringIds.length
    ? await M.SlotGroup.find({ term: term._id, offering: { $in: offeringIds } })
        .sort({ type: 1, groupNumber: 1 })
        .lean()
    : [];
  return {
    requests,
    advisingDeadline: term?.advisingDeadline ?? null,
    canRequest:
      !!schedule &&
      !schedule.processedAt &&
      REQUESTABLE.includes(schedule.workflowStatus) &&
      new Date() < term.advisingDeadline,
    slotOptions: slots.map((s) => ({
      id: s._id,
      offering: s.offering,
      type: s.type,
      groupNumber: s.groupNumber,
      day: s.day,
      startTime: s.startTime,
      endTime: s.endTime,
      room: s.room,
      maxCapacity: s.maxCapacity,
      remaining: Math.max(0, s.maxCapacity - (s.assignedCount ?? 0)),
    })),
  };
};
module.exports = { create, withdraw, decide, list };
