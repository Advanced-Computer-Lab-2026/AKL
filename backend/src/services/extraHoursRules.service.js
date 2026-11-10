const mongoose = require("mongoose");
const M = require("../models");
const E = require("../models/enums");
const AppError = require("../utils/AppError");
const { SLOT_FIELDS, findClash } = require("./scheduleEntry.service");
const fail = (message, code = "EXTRA_HOURS_INVALID", status = 409) => {
  throw new AppError(message, status, code);
};
const hours = (c) =>
  (c.lectureHours || 0) + (c.tutorialHours || 0) + (c.labHours || 0);
const ids = (entries) => [
  ...new Set(
    entries.flatMap((e) =>
      SLOT_FIELDS.map(([f]) => e[f])
        .filter(Boolean)
        .map(String),
    ),
  ),
];
const transaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    if (err.code === 11000 || err.name === "VersionError")
      fail(
        "Another action changed this record. Refresh and retry.",
        "CONFLICT",
      );
    throw err;
  } finally {
    await session.endSession();
  }
};
const assertStaff = async (actor, session) => {
  if (![E.Role.ADVISOR, E.Role.COORDINATOR].includes(actor.role))
    fail("Staff access required.", "FORBIDDEN", 403);
  if (actor.role === E.Role.ADVISOR) {
    const advisor = await M.User.findById(actor._id).session(session);
    if (advisor?.advisorProfile?.advisingStatus !== E.AdvisingStatus.ACTIVE)
      fail("Advisor is not active.", "FORBIDDEN", 403);
  }
};
const studentFor = async (studentId, session) => {
  const student = await M.User.findById(studentId).session(session);
  if (
    !student ||
    student.role !== E.Role.STUDENT ||
    student.studentProfile?.studentType !== E.StudentType.ADVISING
  )
    fail("Advising student not found.", "STUDENT_NOT_FOUND", 404);
  if (!student.isActive) fail("Student is inactive.");
  return student;
};
const termFor = async (termId, session, checkDeadline = true) => {
  const term = await M.AcademicTerm.findById(termId).session(session);
  if (!term) fail("Term not found.", "TERM_NOT_FOUND", 404);
  if (
    checkDeadline &&
    (new Date() > term.advisingDeadline || new Date() < term.termStart)
  )
    fail("The advising period is closed.", "ADVISING_CLOSED");
  return term;
};
const allowance = (profile) => {
  const semester = profile.currentSemester;
  const standard =
    semester >= 8
      ? 24
      : semester === 7
        ? 28
        : semester >= 5
          ? 30
          : semester >= 3
            ? 34
            : null;
  if (standard === null)
    fail(
      "The requirements do not define an allowance for semesters 1–2.",
      "ALLOWANCE_UNDEFINED",
    );
  const probation =
    profile.academicStanding === E.AcademicStanding.PROBATION ||
    profile.gpa >= 3.7;
  return {
    standard: probation ? Math.ceil(standard * 0.75) : standard,
    probation,
  };
};
const audit = async (actor, request, action, note, session) => {
  request.history.push({ actor: actor._id, action, note, at: new Date() });
  await M.ActivityLog.create(
    [
      {
        actor: actor._id,
        actorSnapshot: {
          fullName: actor.fullName,
          email: actor.email,
          role: actor.role,
        },
        action,
        entityType: "extraHoursRequests",
        entityId: request._id,
        student: request.student,
        term: request.term,
        details: {
          note,
          decision: request.decision,
          settlementStatus: request.settlementStatus,
        },
      },
    ],
    { session },
  );
};
const fence = async (schedule, actor, session) => {
  schedule.extraHoursRevision = (schedule.extraHoursRevision || 0) + 1;
  schedule.updatedBy = actor._id;
  await schedule.save({ session });
};
/**
 * Seats. An advising schedule holds one seat in every slot it lists
 * (`schedule.reservedSlots`) from the moment the slot is assigned in its
 * draft. Each change is one conditional update, run inside the caller's
 * transaction: a seat is taken only while `assignedCount < maxCapacity`, so
 * of two users racing for the final seat exactly one succeeds. The loser's
 * update matches nothing (or hits a write conflict and is retried by
 * withTransaction against the new count), and the whole transaction rolls back.
 */
const heldSlots = (schedule) => (schedule.reservedSlots || []).map(String);
/** Takes a seat in each slot of `slotIds` the schedule does not already hold. */
const holdSeats = async (schedule, slotIds, session, entries = []) => {
  const held = heldSlots(schedule);
  for (const id of [...new Set(slotIds.map(String))].filter(
    (id) => !held.includes(id),
  )) {
    const result = await M.SlotGroup.updateOne(
      { _id: id, $expr: { $lt: ["$assignedCount", "$maxCapacity"] } },
      { $inc: { assignedCount: 1 } },
      { session },
    );
    if (result.modifiedCount !== 1) {
      const entry = entries.find((e) =>
        SLOT_FIELDS.some(([field]) => String(e[field]) === id),
      );
      const course =
        entry && (await M.Course.findById(entry.course).session(session));
      fail(
        `${course ? course.code : "A course"}: the selected slot has no seats left. Pick another slot.`,
        "SLOT_FULL",
      );
    }
    held.push(id);
  }
  schedule.reservedSlots = held;
};
/** Gives back the seat of each slot of `slotIds` the schedule holds. */
const releaseSeats = async (schedule, slotIds, session) => {
  const releasing = new Set(slotIds.map(String));
  for (const id of heldSlots(schedule).filter((id) => releasing.has(id))) {
    const result = await M.SlotGroup.updateOne(
      { _id: id, assignedCount: { $gt: 0 } },
      { $inc: { assignedCount: -1 } },
      { session },
    );
    if (result.modifiedCount !== 1)
      fail("Seat counts need reconciliation.", "CAPACITY_INCONSISTENT");
  }
  schedule.reservedSlots = heldSlots(schedule).filter(
    (id) => !releasing.has(id),
  );
};
/** Makes the held seats match `entries` exactly: releases dropped slots first, then holds new ones. */
const syncSeats = async (schedule, entries, session) => {
  const next = ids(entries);
  await releaseSeats(
    schedule,
    heldSlots(schedule).filter((id) => !next.includes(id)),
    session,
  );
  await holdSeats(schedule, next, session, entries);
};
const activeRequests = (schedule, session) =>
  M.ExtraHoursRequest.find({
    schedule: schedule._id,
    activatedAt: { $exists: true },
    decision: E.ExtraHoursDecision.APPROVED,
  }).session(session);
/** Validate the complete set against current academic data; drafts may omit slots. */
const validateEntries = async (
  student,
  term,
  entries,
  session,
  complete = false,
  reserved = [],
) => {
  const offerings = await M.CourseOffering.find({
    _id: { $in: entries.map((e) => e.offering) },
    term: term._id,
    publicationStatus: E.PublicationStatus.PUBLISHED,
  }).session(session);
  const courses = await M.Course.find({
    _id: { $in: offerings.map((o) => o.course) },
  }).session(session);
  const enrollments = await M.CourseEnrollment.find({
    student: student._id,
  }).session(session);
  const passed = new Set(
    enrollments
      .filter((e) => e.status === E.EnrollmentStatus.PASSED)
      .map((e) => String(e.course)),
  );
  const slots = await M.SlotGroup.find({
    offering: { $in: offerings.map((o) => o._id) },
  }).session(session);
  const selected = [];
  const resolved = [];
  const seen = new Set();
  for (const entry of entries) {
    const offering = offerings.find(
      (o) => String(o._id) === String(entry.offering),
    );
    const course =
      offering &&
      courses.find((c) => String(c._id) === String(offering.course));
    if (!course || !course.isAvailable)
      fail("An offering is unavailable or unpublished.");
    if (seen.has(String(course._id))) fail("Duplicate course.");
    seen.add(String(course._id));
    if (passed.has(String(course._id)))
      fail(`${course.code} was already completed.`);
    if (
      !course.majors.includes(student.studentProfile.major) ||
      course.recommendedSemester > student.studentProfile.currentSemester ||
      !course.offeringSeasons.includes(term.season)
    )
      fail(`${course.code} is not eligible for this student and season.`);
    if (
      offering.eligibleGroups.length &&
      !offering.eligibleGroups.some(
        (g) =>
          g.major === student.studentProfile.major &&
          g.semester === student.studentProfile.currentSemester,
      )
    )
      fail(`${course.code} is not offered to this group.`);
    if (course.prerequisites.some((id) => !passed.has(String(id))))
      fail(`${course.code} has unmet prerequisites.`);
    const out = { offering: offering._id, course: course._id };
    for (const [field, type] of SLOT_FIELDS) {
      if (!entry[field]) continue;
      const slot = slots.find(
        (s) =>
          String(s._id) === String(entry[field]) &&
          String(s.offering) === String(offering._id) &&
          s.type === type,
      );
      if (!slot) fail(`Invalid ${field} for ${course.code}.`);
      if (
        slot.assignedCount >= slot.maxCapacity &&
        !reserved.map(String).includes(String(slot._id))
      )
        fail(`${course.code} has a full slot.`, "SLOT_FULL");
      out[field] = slot._id;
      selected.push(slot);
    }
    if (complete)
      for (const [field, type] of SLOT_FIELDS.slice(0, 3)) {
        if (
          (course[`${type.toLowerCase()}Hours`] > 0 ||
            slots.some(
              (s) =>
                String(s.offering) === String(offering._id) && s.type === type,
            )) &&
          !out[field]
        )
          fail(
            `${course.code} is missing a ${type.toLowerCase()} slot.`,
            "DRAFT_INCOMPLETE",
          );
      }
    resolved.push(out);
  }
  const clash = findClash(selected);
  if (clash) {
    const describe = (slot) => {
      const offering = offerings.find(
        (o) => String(o._id) === String(slot.offering),
      );
      const course =
        offering &&
        courses.find((c) => String(c._id) === String(offering.course));
      return `${course ? course.code : "a course"} ${slot.type.toLowerCase()} (${slot.day} ${slot.startTime}–${slot.endTime})`;
    };
    fail(
      `The ${describe(clash[0])} overlaps the ${describe(clash[1])}. A student cannot attend two classes at the same time, so pick slots that do not overlap.`,
      "SLOT_CLASH",
    );
  }
  if (complete) {
    if (!entries.length) fail("The schedule is empty.", "DRAFT_INCOMPLETE");
    const mandatory = enrollments.filter(
      (e) =>
        [E.EnrollmentStatus.FAILED, E.EnrollmentStatus.UNATTENDED].includes(
          e.status,
        ) && !passed.has(String(e.course)),
    );
    if (mandatory.some((e) => !seen.has(String(e.course))))
      fail("A mandatory course is missing.", "MANDATORY_COURSE_MISSING");
  }
  return {
    entries: resolved,
    courses,
    enrollments,
    totalHours: courses.reduce((sum, c) => sum + hours(c), 0),
  };
};
const quote = async (student, term, schedule, entries, session) => {
  const { standard, probation } = allowance(student.studentProfile);
  if (probation)
    fail(
      "Probation students cannot receive extra hours.",
      "PROBATION_EXTRA_HOURS",
    );
  const assessment = await M.AdvisingAssessment.findOne({
    student: student._id,
    term: term._id,
  }).session(session);
  const year = new Date();
  year.setUTCFullYear(year.getUTCFullYear() + 1);
  const graduatingWithinYear = Boolean(
    assessment?.expectedGraduationDate &&
    assessment.expectedGraduationDate >= new Date() &&
    assessment.expectedGraduationDate <= year,
  );
  const checked = await validateEntries(
    student,
    term,
    [...schedule.entries, ...entries],
    session,
  );
  const base = new Set(schedule.entries.map((e) => String(e.course)));
  const additions = checked.courses.filter((c) => !base.has(String(c._id)));
  if (!additions.length) fail("Choose at least one additional course.");
  const maximum = graduatingWithinYear ? 34 : Math.min(34, standard + 3);
  if (checked.totalHours <= standard)
    fail(
      "These courses fit the standard allowance; add them to the ordinary draft.",
      "EXTRA_HOURS_NOT_REQUIRED",
    );
  if (checked.totalHours > maximum)
    fail(
      `The resulting schedule exceeds the ${maximum}-hour limit.`,
      "HOUR_LIMIT",
    );
  const items = additions.map((c) => {
    const repeated = checked.enrollments.some(
      (e) =>
        String(e.course) === String(c._id) &&
        [E.EnrollmentStatus.FAILED, E.EnrollmentStatus.UNATTENDED].includes(
          e.status,
        ),
    );
    const rateCents = repeated ? 100000 : 80000;
    return {
      course: c._id,
      code: c.code,
      name: c.name,
      hours: hours(c),
      repeated,
      rateCents,
      amountCents: Math.round(hours(c) * rateCents),
    };
  });
  return {
    entries: checked.entries.filter((e) => !base.has(String(e.course))),
    items,
    requestedHours: items.reduce((s, i) => s + i.hours, 0),
    standardAllowance: standard,
    graduatingWithinYear,
    totalHours: checked.totalHours,
    amountCents: items.reduce((s, i) => s + i.amountCents, 0),
  };
};
module.exports = {
  fail,
  hours,
  ids,
  transaction,
  assertStaff,
  studentFor,
  termFor,
  allowance,
  audit,
  fence,
  holdSeats,
  releaseSeats,
  syncSeats,
  activeRequests,
  validateEntries,
  quote,
};
