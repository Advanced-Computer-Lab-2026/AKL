const mongoose = require("mongoose");
const M = require("../models");
const E = require("../models/enums");
const AppError = require("../utils/AppError");
const { SLOT_FIELDS, findClash } = require("./scheduleEntry.service");
const {
  bachelorCourseIssues,
  projectInTerm,
} = require("../utils/bachelorProject");
const {
  isOnProbation,
  probationAllowanceFor,
  standardAllowanceFor,
} = require("../utils/creditHours");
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
/** True when `actor` is a coordinator or the advisor currently assigned to `student`. */
const isAssignedAdvisor = (actor, student) => {
  if (actor.role !== E.Role.ADVISOR) return true;
  return (student?.studentProfile?.advisorHistory ?? []).some(
    (entry) =>
      !entry.endedAt &&
      String(entry.advisor?._id ?? entry.advisor) === String(actor._id),
  );
};
/** Rejects advisors trying to modify records of students they are not currently advising. */
const assertAssignedAdvisor = (actor, student) => {
  if (!isAssignedAdvisor(actor, student)) {
    fail(
      "Only the advisor currently assigned to this student can make changes.",
      "NOT_ASSIGNED_ADVISOR",
      403,
    );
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
  const standard = standardAllowanceFor(profile.currentSemester);
  if (standard === null)
    fail(
      "The requirements do not define an allowance for semesters 1-2.",
      "ALLOWANCE_UNDEFINED",
    );
  const probation = isOnProbation(profile);
  return {
    standard: probation ? probationAllowanceFor(standard) : standard,
    probation,
  };
};
/** Whether the student takes the bachelor project in this term (Req 60). */
const hasBachelorProject = (student, term) =>
  Boolean(projectInTerm(student, term));
/**
 * The usable allowance in the project's term: none. Req 60 treats the courses taken with the
 * project as extra hours, which go through the extra-hours approval and payment flow. Courses
 * added before the project count too (our reading; the requirement doesn't mention them).
 */
const allowanceWithProject = (allowed, student, term) =>
  allowed !== null && hasBachelorProject(student, term) ? 0 : allowed;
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
/**
 * Validation issue categories, in the order a schedule's issues are listed.
 * Every issue is `{ category, code, message, course? }`.
 */
const IssueCategory = Object.freeze({
  MANDATORY_COURSES: "MANDATORY_COURSES",
  REQUIRED_SLOTS: "REQUIRED_SLOTS",
  PREREQUISITES: "PREREQUISITES",
  OFFERINGS: "OFFERINGS",
  CLASHES: "CLASHES",
  CAPACITY: "CAPACITY",
  CREDIT_HOURS: "CREDIT_HOURS",
  BACHELOR_PROJECT: "BACHELOR_PROJECT",
  EXTRA_HOURS: "EXTRA_HOURS",
  SLOT_CHANGE_REQUESTS: "SLOT_CHANGE_REQUESTS",
});
const C = IssueCategory;
const titleCase = (value) =>
  String(value).charAt(0) + String(value).slice(1).toLowerCase();
/** Course id -> code, for naming the prerequisites of `courses`. */
const prerequisiteCodes = async (courses, session) => {
  const ids = [
    ...new Set(courses.flatMap((c) => (c.prerequisites || []).map(String))),
  ];
  if (!ids.length) return new Map();
  const found = await M.Course.find({ _id: { $in: ids } })
    .select("code")
    .session(session);
  return new Map(found.map((c) => [String(c._id), c.code]));
};
/**
 * Why `student` may not take `course` (offered by `offering`) this `term`, as
 * `{ category, code, reason }` items; empty when eligible. This is the single
 * source of the course-level rules: draft saving and validation report these
 * as issues, and the draft editor's course picker greys these courses out.
 *
 * @param {Set<string>} passed - Ids of the courses the student has passed.
 * @param {Map<string,string>} prereqCodes - Course id -> code, for messages.
 */
const eligibilityReasons = (
  student,
  term,
  course,
  offering,
  passed,
  prereqCodes = new Map(),
) => {
  const { major, currentSemester } = student.studentProfile;
  const reasons = [];
  const add = (category, code, reason) =>
    reasons.push({ category, code, reason });
  if (passed.has(String(course._id)))
    add(C.OFFERINGS, "COURSE_COMPLETED", "already passed");
  if (!course.majors.includes(major))
    add(
      C.OFFERINGS,
      "NOT_ELIGIBLE_MAJOR",
      `for ${course.majors.join("/")} majors only; this student is ${major}`,
    );
  if (course.recommendedSemester > currentSemester)
    add(
      C.OFFERINGS,
      "NOT_ELIGIBLE_SEMESTER",
      `recommended for semester ${course.recommendedSemester}; this student is in semester ${currentSemester}`,
    );
  if (!course.offeringSeasons.includes(term.season))
    add(
      C.OFFERINGS,
      "NOT_ELIGIBLE_SEASON",
      `normally offered in ${course.offeringSeasons.map(titleCase).join("/") || "no season"}, not ${titleCase(term.season)}`,
    );
  if (
    offering.eligibleGroups?.length &&
    !offering.eligibleGroups.some(
      (g) => g.major === major && g.semester === currentSemester,
    )
  )
    add(
      C.OFFERINGS,
      "NOT_ELIGIBLE_GROUP",
      `this term's offering is only for ${offering.eligibleGroups
        .map((g) => `${g.major} semester ${g.semester}`)
        .join(", ")}`,
    );
  const missing = (course.prerequisites || []).filter(
    (id) => !passed.has(String(id)),
  );
  if (missing.length)
    add(
      C.PREREQUISITES,
      "PREREQUISITES_UNMET",
      `needs ${missing.map((id) => prereqCodes.get(String(id)) ?? "a prerequisite").join(", ")} passed first`,
    );
  return reasons;
};
const slotText = (slot) => `${slot.day} ${slot.startTime}-${slot.endTime}`;
/**
 * Course ids of the student's mandatory courses this term: failed or
 * unattended, not since passed or being retaken, and with no approved removal
 * request. The same list as mandatoryCourses.service.js (what the draft editor
 * locks). `enrollments` are all of the student's enrollments.
 */
const mandatoryCourseIds = async (student, term, enrollments, session) => {
  const cleared = new Set(
    enrollments
      .filter((e) =>
        [E.EnrollmentStatus.PASSED, E.EnrollmentStatus.IN_PROGRESS].includes(
          e.status,
        ),
      )
      .map((e) => String(e.course)),
  );
  const removed = await M.MandatoryRemovalRequest.find({
    student: student._id,
    term: term._id,
    status: E.RequestStatus.APPROVED,
  })
    .select("course")
    .session(session);
  for (const r of removed) cleared.add(String(r.course));
  return new Set(
    enrollments
      .filter(
        (e) =>
          [E.EnrollmentStatus.FAILED, E.EnrollmentStatus.UNATTENDED].includes(
            e.status,
          ) && !cleared.has(String(e.course)),
      )
      .map((e) => String(e.course)),
  );
};
/**
 * Checks entries against current academic data and records EVERY problem
 * instead of stopping at the first. Drafts may omit slots; `complete` adds the
 * checks processing needs (every required slot, non-empty, mandatory courses).
 * Entries with an unusable offering are reported and left out of `entries`.
 */
const inspectEntries = async (
  student,
  term,
  entries,
  session,
  complete = false,
  reserved = [],
  // A schedule with the bachelor project may have no other course (Req 60: "up to four").
  { allowEmpty = false } = {},
) => {
  const issues = [];
  const add = (category, code, message, course) =>
    issues.push({ category, code, message, ...(course ? { course } : {}) });
  // Every referenced offering, published or not, so even an unusable one can be named.
  const allOfferings = await M.CourseOffering.find({
    _id: { $in: entries.map((e) => e.offering) },
  }).session(session);
  const isUsable = (o) =>
    String(o.term) === String(term._id) &&
    o.publicationStatus === E.PublicationStatus.PUBLISHED;
  const allCourses = await M.Course.find({
    _id: { $in: allOfferings.map((o) => o.course) },
  }).session(session);
  const enrollments = await M.CourseEnrollment.find({
    student: student._id,
  }).session(session);
  const passed = new Set(
    enrollments
      .filter((e) => e.status === E.EnrollmentStatus.PASSED)
      .map((e) => String(e.course)),
  );
  const mandatory = await mandatoryCourseIds(
    student,
    term,
    enrollments,
    session,
  );
  // This term's offerings, published or not: a draft may keep an unpublished one.
  const termOfferings = allOfferings.filter(
    (o) => String(o.term) === String(term._id),
  );
  const slots = await M.SlotGroup.find({
    offering: { $in: termOfferings.map((o) => o._id) },
  }).session(session);
  const courseOf = (offering) =>
    offering &&
    allCourses.find((c) => String(c._id) === String(offering.course));
  const heldIds = reserved.map(String);
  const selected = [];
  const resolved = [];
  const courses = [];
  const seen = new Set();
  for (const entry of entries) {
    const anyOffering = allOfferings.find(
      (o) => String(o._id) === String(entry.offering),
    );
    const course = courseOf(anyOffering);
    if (
      !anyOffering ||
      !course ||
      String(anyOffering.term) !== String(term._id)
    ) {
      add(
        C.OFFERINGS,
        "OFFERING_MISSING",
        course
          ? `${course.code}'s offering is not part of this term.`
          : "A course in the schedule no longer has an offering.",
        course?.code,
      );
      continue;
    }
    // Unpublished (or the course withdrawn) this term: reported, but the rest
    // of the entry is still checked so a draft can be saved with it.
    if (!isUsable(anyOffering) || !course.isAvailable)
      add(
        C.OFFERINGS,
        "OFFERING_UNAVAILABLE",
        `${course.code}'s offering is unpublished or not available this term.`,
        course.code,
      );
    const offering = anyOffering;
    if (seen.has(String(course._id))) {
      add(
        C.OFFERINGS,
        "DUPLICATE_COURSE",
        `${course.code} is in the schedule twice.`,
        course.code,
      );
      continue;
    }
    seen.add(String(course._id));
    courses.push(course);
    const prereqCodes = await prerequisiteCodes([course], session);
    // A mandatory course is a retake the student must take, whatever its
    // usual major, semester, season or group.
    if (!mandatory.has(String(course._id)))
      for (const reason of eligibilityReasons(
        student,
        term,
        course,
        offering,
        passed,
        prereqCodes,
      ))
        add(
          reason.category,
          reason.code,
          `${course.code}: ${reason.reason}.`,
          course.code,
        );
    const out = { offering: offering._id, course: course._id };
    for (const [field, type] of SLOT_FIELDS) {
      if (!entry[field]) continue;
      const slot = slots.find(
        (s) =>
          String(s._id) === String(entry[field]) &&
          String(s.offering) === String(offering._id) &&
          s.type === type,
      );
      if (!slot) {
        add(
          C.REQUIRED_SLOTS,
          "INVALID_SLOT",
          `${course.code}'s ${type.toLowerCase()} slot no longer exists; pick another.`,
          course.code,
        );
        continue;
      }
      if (
        slot.assignedCount >= slot.maxCapacity &&
        !heldIds.includes(String(slot._id))
      )
        add(
          C.CAPACITY,
          "SLOT_FULL",
          `${course.code}'s ${type.toLowerCase()} (${slotText(slot)}) is full: ${slot.assignedCount}/${slot.maxCapacity} seats taken.`,
          course.code,
        );
      out[field] = slot._id;
      selected.push({ slot, course });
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
          add(
            C.REQUIRED_SLOTS,
            "DRAFT_INCOMPLETE",
            `${course.code} is missing a ${type.toLowerCase()} slot.`,
            course.code,
          );
      }
    resolved.push(out);
  }
  // Every overlapping pair, not just the first.
  for (let i = 0; i < selected.length; i += 1)
    for (let j = i + 1; j < selected.length; j += 1) {
      const [a, b] = [selected[i], selected[j]];
      if (findClash([a.slot, b.slot]))
        add(
          C.CLASHES,
          "SLOT_CLASH",
          `The ${a.course.code} ${a.slot.type.toLowerCase()} (${slotText(a.slot)}) overlaps the ${b.course.code} ${b.slot.type.toLowerCase()} (${slotText(b.slot)}). A student cannot attend two classes at the same time, so pick slots that do not overlap.`,
          a.course.code,
        );
    }
  if (complete) {
    if (!entries.length && !allowEmpty)
      add(C.REQUIRED_SLOTS, "DRAFT_INCOMPLETE", "The schedule is empty.");
    const missingMandatory = [...mandatory].filter((id) => !seen.has(id));
    if (missingMandatory.length) {
      const missing = await M.Course.find({ _id: { $in: missingMandatory } })
        .select("code")
        .session(session);
      for (const course of missing)
        add(
          C.MANDATORY_COURSES,
          "MANDATORY_COURSE_MISSING",
          `${course.code} is a mandatory course (failed or unattended) and is not in the schedule.`,
          course.code,
        );
    }
  }
  return {
    issues,
    entries: resolved,
    courses,
    enrollments,
    totalHours: courses.reduce((sum, c) => sum + hours(c), 0),
  };
};
/**
 * Issues a draft may be SAVED with: they are listed by validation and still
 * block marking it ready and processing. Everything else (overlaps, full
 * slots, unmet prerequisites, ineligible major/semester/season/group, already
 * passed, duplicates, missing offerings, invalid slots, removed paid
 * extra-hours courses) blocks saving too. (Missing required slots and
 * mandatory courses are only checked for a complete schedule, so a draft
 * never hits them on save anyway.)
 */
const DRAFT_SAVE_ALLOWED = Object.freeze(
  new Set([
    "MANDATORY_COURSE_MISSING",
    "DRAFT_INCOMPLETE",
    "OFFERING_UNAVAILABLE",
    "HOUR_LIMIT",
    // With a bachelor project the draft may not hold more than two core and two humanities
    // courses: that is refused on save (BACHELOR_TOO_MANY_*). Eligibility is reported by validation.
    "BACHELOR_NOT_ELIGIBLE",
    // Semesters 1-2 have no defined allowance: their drafts can still be
    // built and saved; the missing allowance blocks marking them ready.
    "ALLOWANCE_UNDEFINED",
  ]),
);
/** The first issue not in `allowed`, or undefined. */
const firstBlocking = (issues, allowed = new Set()) =>
  issues.find((issue) => !allowed.has(issue.code));
/**
 * Like inspectEntries, but throws the first issue not in `allowed`: for
 * saving (with DRAFT_SAVE_ALLOWED), extra-hours quotes and processing (all block).
 */
const validateEntries = async (
  student,
  term,
  entries,
  session,
  complete = false,
  reserved = [],
  allowed = new Set(),
) => {
  const { issues, ...checked } = await inspectEntries(
    student,
    term,
    entries,
    session,
    complete,
    reserved,
  );
  const blocking = firstBlocking(issues, allowed);
  if (blocking) fail(blocking.message, blocking.code);
  return checked;
};
const quote = async (student, term, schedule, entries, session) => {
  const { standard: profileStandard, probation } = allowance(
    student.studentProfile,
  );
  if (probation)
    fail(
      "Probation students cannot receive extra hours.",
      "PROBATION_EXTRA_HOURS",
    );
  // With a bachelor project every course is extra hours: none of the allowance is usable and the
  // +3 cap doesn't apply (the course mix below limits what can be taken instead).
  const withProject = hasBachelorProject(student, term);
  const standard = allowanceWithProject(profileStandard, student, term);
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
  // A requested course may already be ticked in the draft (staff can draft
  // past the allowance); it then keeps its draft entry and slots instead of
  // being added a second time.
  const requestedOfferings = new Set(entries.map((e) => String(e.offering)));
  const drafted = new Set(schedule.entries.map((e) => String(e.offering)));
  const checked = await validateEntries(
    student,
    term,
    [
      ...schedule.entries,
      ...entries.filter((e) => !drafted.has(String(e.offering))),
    ],
    session,
  );
  const requested = new Set(
    checked.entries
      .filter((e) => requestedOfferings.has(String(e.offering)))
      .map((e) => String(e.course)),
  );
  const additions = checked.courses.filter((c) => requested.has(String(c._id)));
  if (!additions.length) fail("Choose the course to charge the extra hours to.");
  // Req 64: in the bachelor project's term every course is extra hours, so the request covers all
  // of them. Otherwise only the hours over the allowance are paid for, at one chosen course's rate.
  if (withProject && additions.length !== checked.courses.length)
    fail(
      "With the bachelor project every course is extra hours, so choose all of the schedule's courses.",
      "ALL_COURSES_REQUIRED",
    );
  if (!withProject && additions.length > 1)
    fail("Choose one course to charge the extra hours to.");
  const maximum =
    graduatingWithinYear || withProject ? 34 : Math.min(34, standard + 3);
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
  if (withProject) {
    const [issue] = bachelorCourseIssues(checked.courses);
    if (issue) fail(issue.message, issue.code);
  }
  // The extra hours are the schedule's total minus the allowance, whatever the chosen course's length.
  const extraHours = checked.totalHours - standard;
  const isRepeated = (c) =>
    checked.enrollments.some(
      (e) =>
        String(e.course) === String(c._id) &&
        [E.EnrollmentStatus.FAILED, E.EnrollmentStatus.UNATTENDED].includes(
          e.status,
        ),
    );
  // While the schedule holds a repeated course, the extra hours are charged to a repeated one.
  // With the bachelor project each course carries its own hours, so this doesn't apply.
  if (
    !withProject &&
    checked.courses.some(isRepeated) &&
    !additions.every(isRepeated)
  )
    fail(
      "The schedule has a repeated course, so charge the extra hours to a repeated course.",
      "REPEATED_COURSE_REQUIRED",
    );
  const items = additions.map((c) => {
    const repeated = isRepeated(c);
    const rateCents = repeated ? 100000 : 80000;
    // With the bachelor project each course is charged for its own hours, at its own rate.
    const itemHours = withProject ? hours(c) : extraHours;
    return {
      course: c._id,
      code: c.code,
      name: c.name,
      hours: itemHours,
      repeated,
      rateCents,
      amountCents: Math.round(itemHours * rateCents),
    };
  });
  return {
    entries: checked.entries.filter((e) => requested.has(String(e.course))),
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
  isAssignedAdvisor,
  assertAssignedAdvisor,
  studentFor,
  termFor,
  allowance,
  allowanceWithProject,
  hasBachelorProject,
  audit,
  fence,
  holdSeats,
  releaseSeats,
  syncSeats,
  activeRequests,
  IssueCategory,
  eligibilityReasons,
  mandatoryCourseIds,
  prerequisiteCodes,
  inspectEntries,
  DRAFT_SAVE_ALLOWED,
  firstBlocking,
  validateEntries,
  quote,
};
