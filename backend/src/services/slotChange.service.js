/**
 * @file slotChange.service.js
 * @description Reqs 43-48: Advisors and Coordinators work through advising students' slot-change
 * requests. An Advisor sees the requests of the students they currently advise; a Coordinator sees
 * all. The list is searchable and filterable (Reqs 44, 45), a request opens with a comparison of the
 * current slot and the alternatives (Reqs 46, 47), and it is approved with a replacement slot or
 * rejected (Req 48). Students create and withdraw requests (Reqs 40-42); that side is not here.
 */

const mongoose = require("mongoose");
const M = require("../models");
const E = require("../models/enums");
const AppError = require("../utils/AppError");
const { DEFAULT_LIMIT, MAX_LIMIT } = require("../config/constants");
const { getCurrentTerm } = require("../utils/term");
const R = require("./extraHoursRules.service");
const { matchesSearch } = require("./advisingStudents.service");
const { emitSlotChangeDecisionNotification } = require("./notification.service");
const {
  approvalBlock,
  buildComparison,
  idOf,
  loadOtherSlots,
  locateCurrentSlot,
  replacementProblem,
  slotSummary,
} = require("./slotChangeComparison.service");

const { fail } = R;

/** What a row needs from the other collections. */
const POPULATE = [
  {
    path: "student",
    select: "fullName email studentProfile.studentId studentProfile.major studentProfile.currentSemester studentProfile.advisorHistory",
    populate: { path: "studentProfile.advisorHistory.advisor", select: "fullName" },
  },
  { path: "course", select: "code name" },
  { path: "currentSlot" },
  { path: "replacementSlot" },
  { path: "decidedBy", select: "fullName" },
  { path: "respondedBy", select: "fullName" },
];

const notFound = () => fail("Slot-change request not found.", "REQUEST_NOT_FOUND", 404);

/** The advisor of a student's open advisorHistory entry (populated or not), as an id string. */
const currentAdvisorOf = (student) => {
  const advisor = (student?.studentProfile?.advisorHistory ?? []).find((entry) => !entry.endedAt)?.advisor;
  return advisor ? { id: idOf(advisor), fullName: advisor.fullName ?? null } : null;
};

/** Ids of the advising students whose requests the actor may see; null means all of them. */
const visibleStudentIds = async (actor, session) => {
  if (actor.role === E.Role.COORDINATOR) return null;
  const students = await M.User.find({
    role: E.Role.STUDENT,
    "studentProfile.studentType": E.StudentType.ADVISING,
    "studentProfile.advisorHistory": { $elemMatch: { advisor: actor._id, endedAt: null } },
  })
    .select("_id")
    .session(session)
    .lean();
  return students.map((student) => student._id);
};

/** The request as the screens show it. `request` must be populated and plain. */
const toRow = (request) => {
  const advisor = currentAdvisorOf(request.student);
  return {
    id: idOf(request),
    status: request.status,
    createdAt: request.createdAt,
    statusUpdatedAt: request.statusUpdatedAt ?? request.respondedAt ?? request.createdAt,
    student: request.student && {
      id: idOf(request.student),
      fullName: request.student.fullName,
      studentId: request.student.studentProfile?.studentId ?? null,
      email: request.student.email,
      major: request.student.studentProfile?.major ?? null,
      currentSemester: request.student.studentProfile?.currentSemester ?? null,
    },
    advisor,
    course: request.course && { id: idOf(request.course), code: request.course.code, name: request.course.name },
    slotType: request.slotType ?? request.componentType,
    currentSlot: slotSummary(request.currentSlot),
    note: request.note ?? request.preferenceNote ?? null,
    replacementSlot: slotSummary(request.replacementSlot),
    responseNote: request.responseNote ?? request.response ?? null,
    decidedBy: request.decidedBy?.fullName ?? request.respondedBy?.fullName ?? null,
    decidedAt: request.decidedAt ?? request.respondedAt ?? null,
  };
};

const toBound = (value, isEnd) => {
  if (!value) return null;
  const date = new Date(value);
  // A bare day covers the whole day, so "to" includes it.
  if (isEnd && /^\d{4}-\d{2}-\d{2}$/.test(value)) date.setUTCHours(23, 59, 59, 999);
  return date;
};

const normalizeCode = (value) => String(value ?? "").toLowerCase().replace(/\s+/g, "");

/** Req 44: student ID, name (or email) as in the advising list, or the course code. */
const matchesRequest = (row, search) =>
  matchesSearch(
    { studentId: row.student?.studentId, fullName: row.student?.fullName ?? "", email: row.student?.email ?? "" },
    search,
  ) || normalizeCode(row.course?.code).includes(normalizeCode(search));

/** Requests that still need an answer come first; everything else is newest first. */
const compareRows = (a, b) => {
  const aPending = a.status === E.SlotChangeStatus.PENDING;
  if (aPending !== (b.status === E.SlotChangeStatus.PENDING)) return aPending ? -1 : 1;
  return new Date(b.createdAt) - new Date(a.createdAt);
};

const emptyList = (query, term) => ({
  data: [],
  meta: {
    page: 1,
    limit: query.limit,
    total: 0,
    totalPages: 1,
    term: term ? { academicYear: term.academicYear, season: term.season } : null,
    counts: { all: 0, pending: 0 },
    options: { courses: [], advisors: null },
  },
});

/** The current term, or null before any term has started (the list is then simply empty). */
const currentTermOrNull = async () => {
  try {
    return await getCurrentTerm();
  } catch (err) {
    if (err.code === "NO_ACTIVE_TERM") return null;
    throw err;
  }
};

/**
 * Reqs 43-45: the current term's slot-change requests the actor may see, searched (`q`) and
 * filtered (`status`, `advisor`, `course`, `from`, `to`), pending ones first. Every filter combines
 * with the others. A page past the end is clamped to the last one.
 *
 * @param {Object} actor - The signed-in Advisor or Coordinator.
 * @param {Object} query - Validated by slotChange.validator.js.
 * @returns {Promise<{ data: Object[], meta: Object }>}
 */
const list = async (actor, query) => {
  await R.assertStaff(actor);
  const term = await currentTermOrNull();
  if (!term) return emptyList(query, null);

  const scope = await visibleStudentIds(actor);
  let students = scope;
  if (query.advisor && query.advisor.length) {
    const advisors = Array.isArray(query.advisor) ? query.advisor : [query.advisor];
    // An Advisor's own scope already limits this to their students, so choosing another advisor finds nothing.
    const ofAdvisor = await M.User.find({
      role: E.Role.STUDENT,
      "studentProfile.advisorHistory": { $elemMatch: { advisor: { $in: advisors }, endedAt: null } },
    })
      .select("_id")
      .lean();
    const wanted = new Set(ofAdvisor.map((student) => idOf(student)));
    students = (scope ?? ofAdvisor.map((student) => student._id)).filter((id) => wanted.has(idOf(id)));
  }

  const inScope = { term: term._id, ...(scope && { student: { $in: scope } }) };
  const filter = {
    term: term._id,
    ...(students && { student: { $in: students } }),
    ...(query.status && query.status.length && { status: { $in: Array.isArray(query.status) ? query.status : [query.status] } }),
    ...(query.course && query.course.length && { course: { $in: Array.isArray(query.course) ? query.course : [query.course] } }),
  };
  const [from, to] = [toBound(query.from, false), toBound(query.to, true)];
  if (from || to) filter.createdAt = { ...(from && { $gte: from }), ...(to && { $lte: to }) };

  const [requests, all, pending, courseIds] = await Promise.all([
    M.SlotChangeRequest.find(filter).populate(POPULATE).lean(),
    M.SlotChangeRequest.countDocuments(inScope),
    M.SlotChangeRequest.countDocuments({ ...inScope, status: E.SlotChangeStatus.PENDING }),
    M.SlotChangeRequest.distinct("course", inScope),
  ]);
  const courses = await M.Course.find({ _id: { $in: courseIds } })
    .select("code name")
    .sort({ code: 1 })
    .lean();
  // Only a Coordinator can pick an advisor; an Advisor's list is already their own students'.
  const advisors =
    actor.role === E.Role.COORDINATOR
      ? await M.User.find({ role: E.Role.ADVISOR }).select("fullName advisorProfile.advisingStatus").sort({ fullName: 1 }).lean()
      : null;

  const search = query.q?.trim();
  const rows = requests
    .map(toRow)
    .filter((row) => !search || matchesRequest(row, search))
    .sort(compareRows);

  const limit = Math.min(query.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
  const totalPages = Math.max(1, Math.ceil(rows.length / limit));
  const page = Math.min(query.page, totalPages);
  return {
    data: rows.slice((page - 1) * limit, page * limit),
    meta: {
      page,
      limit,
      total: rows.length,
      totalPages,
      term: { academicYear: term.academicYear, season: term.season },
      counts: { all, pending },
      options: {
        courses: courses.map((c) => ({ id: idOf(c), code: c.code, name: c.name })),
        advisors:
          advisors &&
          advisors.map((a) => ({
            id: idOf(a),
            fullName: a.fullName,
            isRemoved: a.advisorProfile?.advisingStatus === E.AdvisingStatus.REMOVED,
          })),
      },
    },
  };
};

/**
 * A request the actor may open (an Advisor: only their students'), as a plain populated object.
 * Anything else is a 404 so a request's existence isn't revealed.
 */
const findVisible = async (actor, requestId) => {
  if (!mongoose.isValidObjectId(requestId)) fail("Invalid request ID.", "INVALID_REQUEST_ID", 400);
  const request = await M.SlotChangeRequest.findById(requestId).populate(POPULATE).lean();
  if (!request) notFound();
  if (actor.role === E.Role.ADVISOR && currentAdvisorOf(request.student)?.id !== idOf(actor)) notFound();
  return request;
};

/**
 * Reqs 46-47: one request with, while it is pending, the comparison to decide from: the current
 * slot and the alternatives with seats left and clashes. `canDecide` is false once it is decided.
 *
 * @param {Object} actor - The signed-in Advisor or Coordinator.
 * @param {string} requestId
 * @returns {Promise<Object>}
 */
const detail = async (actor, requestId) => {
  await R.assertStaff(actor);
  const request = await findVisible(actor, requestId);
  const row = toRow(request);
  const isPending = request.status === E.SlotChangeStatus.PENDING;
  const schedule = await M.Schedule.findById(request.schedule).lean();
  return {
    ...row,
    scheduleStatus: schedule?.workflowStatus ?? null,
    canDecide: isPending,
    comparison: isPending ? await buildComparison(request, schedule) : null,
  };
};

const logDecision = (actor, request, details, session) =>
  M.ActivityLog.create(
    [
      {
        actor: actor._id,
        actorSnapshot: { fullName: actor.fullName, email: actor.email, role: actor.role },
        action: `SLOT_CHANGE_${request.status}`,
        entityType: "slotChangeRequests",
        entityId: request._id,
        student: request.student,
        term: request.term,
        details,
      },
    ],
    { session },
  );

/**
 * Moves the student into the replacement slot: revalidates seats and clashes against the current
 * data, then takes the new seat, frees the old one and updates the schedule entry. Runs inside the
 * caller's transaction, so a failure anywhere leaves seats and schedule untouched.
 */
const applyReplacement = async (actor, request, replacementSlotId, session) => {
  const schedule = await M.Schedule.findById(request.schedule).session(session);
  const located = locateCurrentSlot(schedule, request);
  const block = approvalBlock(schedule, located);
  if (block) fail(block.message, block.code);

  const replacement = await M.SlotGroup.findById(replacementSlotId).session(session);
  if (
    !replacement ||
    idOf(replacement.offering) !== idOf(request.offering) ||
    replacement.type !== request.slotType
  ) {
    fail("The replacement must be another group of the same course and component.", "INVALID_REPLACEMENT", 400);
  }
  const others = await loadOtherSlots(schedule, request.currentSlot, session);
  const problem = replacementProblem(replacement, request.currentSlot, located.entry, others);
  if (problem) fail(problem.message, problem.code);

  // Schedules from before drafts recorded their held seats (`reservedSlots`) had their entries'
  // slots counted; treat them so, as reopening does, or the old seat would never be given back.
  if (!schedule.reservedSlots?.length) schedule.reservedSlots = R.ids(schedule.entries);

  // The new seat is taken only while one is left, in one conditional update, so two requests
  // racing for the last seat cannot both get it; then the old seat is given back.
  await R.holdSeats(schedule, [replacement._id], session, schedule.entries);
  await R.releaseSeats(schedule, [request.currentSlot], session);
  located.entry[located.field] = replacement._id;
  await R.fence(schedule, actor, session);
  return { replacement, courseId: located.entry.course };
};

/**
 * Req 48: approves (with the replacement slot) or rejects a pending request, with an optional
 * response note. Approval revalidates capacity and clashes and then updates the schedule and both
 * slots' seat counts in one transaction. The schedule stays Ready for Student Review. The student is
 * told either way.
 *
 * @param {Object} actor - The signed-in Advisor or Coordinator.
 * @param {string} requestId
 * @param {{ decision: string, replacementSlotId?: string, note?: string }} body
 * @returns {Promise<Object>} The decided request, as `detail` shows it.
 */
const decide = async (actor, requestId, body) => {
  const decidedId = await R.transaction(async (session) => {
    await R.assertStaff(actor, session);
    if (!mongoose.isValidObjectId(requestId)) fail("Invalid request ID.", "INVALID_REQUEST_ID", 400);
    const request = await M.SlotChangeRequest.findById(requestId).session(session);
    if (!request) notFound();
    if (actor.role === E.Role.ADVISOR) {
      const student = await M.User.findById(request.student).select("studentProfile.advisorHistory").session(session).lean();
      if (currentAdvisorOf(student)?.id !== idOf(actor)) notFound();
    }
    if (request.status !== E.SlotChangeStatus.PENDING) {
      fail(`This request was already ${request.status.toLowerCase()}.`, "REQUEST_ALREADY_DECIDED");
    }

    const isApproval = body.decision === E.SlotChangeStatus.APPROVED;
    const applied = isApproval ? await applyReplacement(actor, request, body.replacementSlotId, session) : null;

    const now = new Date();
    request.set({
      status: body.decision,
      replacementSlot: applied?.replacement._id,
      responseNote: body.note || undefined,
      decidedBy: actor._id,
      decidedAt: now,
      statusUpdatedAt: now,
    });
    await request.save({ session });
    // Student-created requests hold this workflow until every request is resolved.
    const schedule = await M.Schedule.findById(request.schedule).session(session);
    if (schedule?.workflowStatus === E.AdvisingWorkflowStatus.CHANGE_REQUEST_PENDING &&
        !(await countPendingForSchedule(schedule, session))) {
      schedule.workflowStatus = E.AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW;
      schedule.requestRevision += 1;
      schedule.updatedBy = actor._id;
      await schedule.save({ session });
    }
    await logDecision(
      actor,
      request,
      {
        note: body.note,
        fromSlot: request.currentSlot,
        ...(applied && { toSlot: applied.replacement._id }),
      },
      session,
    );
    const course = await M.Course.findById(request.course).select("code").session(session).lean();
    await emitSlotChangeDecisionNotification({
      studentId: request.student,
      decision: body.decision,
      requestId: request._id,
      courseCode: course?.code,
      session,
    });
    return request._id;
  });
  return detail(actor, String(decidedId));
};

/** How many of the schedule's slot-change requests still wait for an answer. */
const countPendingForSchedule = (schedule, session) =>
  M.SlotChangeRequest.countDocuments({ schedule: schedule._id, status: E.SlotChangeStatus.PENDING }).session(session);

module.exports = { countPendingForSchedule, decide, detail, list };
