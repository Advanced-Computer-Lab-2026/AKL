const M = require("../models");
const E = require("../models/enums");
const AppError = require("../utils/AppError");
const transaction = require("../utils/transaction");
const { SLOT_FIELDS, findClash } = require("./scheduleEntry.service");
const { buildEntriesView } = require("./schedule.service");
const { isScheduleVisible } = require("./studentCourses.service");
const fail = (message, code = "SWAP_INVALID", status = 409) => {
  throw new AppError(message, status, code);
};
const sameId = (a, b) => String(a) === String(b);
const normal = (actor) => {
  if (
    actor.role !== E.Role.STUDENT ||
    actor.studentProfile?.studentType !== E.StudentType.NORMAL ||
    actor.isActive === false
  )
    fail("Only normal students can swap schedules.", "FORBIDDEN", 403);
};
const currentTerm = async (session) => {
  const term = await M.AcademicTerm.findOne({ termStart: { $lte: new Date() } })
    .sort({ termStart: -1 })
    .session(session);
  if (!term)
    fail("No academic term is currently active.", "NO_ACTIVE_TERM", 404);
  return term;
};
const beforeDeadline = (term) => {
  if (new Date() >= term.swapDeadline)
    fail("The swap deadline has passed.", "SWAP_CLOSED");
};
const snapshot = (s) => ({
  groupNumber: s.groupNumber,
  template: s.template,
  entries: s.entries.map((e) => (e.toObject ? e.toObject() : { ...e })),
});
const signature = (s) =>
  JSON.stringify({
    group: s.groupNumber,
    template: String(s.template || ""),
    entries: s.entries
      .map((e) => [
        String(e.course),
        String(e.offering),
        ...SLOT_FIELDS.map(([f]) => String(e[f] || "")),
      ])
      .sort((a, b) => a[0].localeCompare(b[0])),
  });
const codeSet = (codes) => JSON.stringify([...new Set(codes)].sort());
const fence = async (s, actor, session) => {
  s.requestRevision += 1;
  s.updatedBy = actor._id;
  await s.save({ session });
};
const expireOpen = async (session) => {
  const terms = await M.AcademicTerm.find({
    swapDeadline: { $lte: new Date() },
  })
    .select("_id")
    .session(session);
  const requests = await M.ScheduleSwapRequest.find({
    status: "OPEN",
    term: { $in: terms.map((t) => t._id) },
  }).session(session);
  for (const r of requests) {
    r.status = "EXPIRED";
    await r.save({ session });
    const schedule = await M.Schedule.findById(r.schedule).session(session);
    if (schedule?.workflowStatus === E.NormalWorkflowStatus.SWAP_REQUEST_OPEN) {
      schedule.workflowStatus = E.NormalWorkflowStatus.SWAP_EXPIRED;
      await fence(schedule, { _id: r.student }, session);
    }
  }
};
// Standard schedules in the normal workflow are the processed registration record
// in this application (Req 31/32); there is no separate normal PROCESSED status.
const processed = async (schedule, session) => {
  if (
    !schedule ||
    schedule.scheduleType !== E.ScheduleType.STANDARD ||
    !isScheduleVisible(schedule) ||
    !Number.isInteger(schedule.groupNumber) ||
    !schedule.entries.length
  )
    fail(
      "Both students must have processed schedules.",
      "SCHEDULE_NOT_PROCESSED",
    );
  const courses = await M.Course.find({
    _id: { $in: schedule.entries.map((e) => e.course) },
  })
    .session(session)
    .lean();
  const byId = new Map(courses.map((c) => [String(c._id), c]));
  const slots = await M.SlotGroup.find({
    _id: {
      $in: schedule.entries.flatMap((e) =>
        SLOT_FIELDS.map(([f]) => e[f]).filter(Boolean),
      ),
    },
  })
    .session(session)
    .lean();
  const bySlot = new Map(slots.map((s) => [String(s._id), s]));
  const offerings = await M.CourseOffering.find({
    _id: { $in: schedule.entries.map((e) => e.offering) },
    term: schedule.term,
  })
    .session(session)
    .lean();
  const byOffering = new Map(offerings.map((o) => [String(o._id), o]));
  for (const entry of schedule.entries) {
    const c = byId.get(String(entry.course));
    if (!c || !byOffering.has(String(entry.offering)))
      fail("The processed schedule is incomplete.", "SCHEDULE_NOT_PROCESSED");
    for (const [component, hours] of [
      ["lecture", c.lectureHours],
      ["tutorial", c.tutorialHours],
      ["lab", c.labHours],
    ]) {
      if (hours > 0 && !entry[`${component}Slot`])
        fail("The processed schedule is incomplete.", "SCHEDULE_NOT_PROCESSED");
      if (hours > 3 && !entry[`${component}Slot2`])
        fail("The processed schedule is incomplete.", "SCHEDULE_NOT_PROCESSED");
    }
    for (const [field, type] of SLOT_FIELDS) {
      if (!entry[field]) continue;
      const slot = bySlot.get(String(entry[field]));
      if (
        !slot ||
        !sameId(slot.term, schedule.term) ||
        !sameId(slot.offering, entry.offering) ||
        slot.type !== type
      )
        fail(
          "The processed schedule has an invalid slot.",
          "SCHEDULE_NOT_PROCESSED",
        );
    }
  }
  if (findClash(slots))
    fail(
      "The processed schedule contains overlapping slots.",
      "SCHEDULE_NOT_PROCESSED",
    );
  const codes = schedule.entries.map((e) => byId.get(String(e.course)).code);
  if (new Set(codes).size !== codes.length)
    fail(
      "A processed schedule cannot repeat a course code.",
      "SCHEDULE_NOT_PROCESSED",
    );
  return { codes: [...codes].sort(), byId };
};
const view = async (s, session) => {
  const courses = await M.Course.find({
    _id: { $in: s.entries.map((e) => e.course) },
  })
    .session(session)
    .lean();
  const slots = await M.SlotGroup.find({
    _id: {
      $in: s.entries.flatMap((e) =>
        SLOT_FIELDS.map(([f]) => e[f]).filter(Boolean),
      ),
    },
  })
    .session(session)
    .lean();
  return {
    groupNumber: s.groupNumber,
    ...buildEntriesView(s.entries, {
      courseById: new Map(courses.map((c) => [String(c._id), c])),
      slotById: new Map(slots.map((s) => [String(s._id), s])),
    }),
  };
};
const ownSchedule = (actor, term, session) =>
  M.Schedule.findOne({ student: actor._id, term: term._id }).session(session);
const eligibleGroups = async (actor, term, schedule, codes, session) => {
  const groups = await M.GroupSchedule.find({
    term: term._id,
    major: actor.studentProfile.major,
    semester: actor.studentProfile.currentSemester,
  })
    .session(session)
    .lean();
  const templates = await M.ScheduleTemplate.find({
    term: term._id,
    publicationStatus: "PUBLISHED",
    groupSchedule: { $in: groups.map((g) => g._id) },
    ...(schedule.template && { _id: { $ne: schedule.template } }),
  })
    .session(session)
    .lean();
  const courses = await M.Course.find({
    _id: { $in: templates.flatMap((t) => t.entries.map((e) => e.course)) },
  })
    .session(session)
    .lean();
  const codeById = new Map(courses.map((c) => [String(c._id), c.code]));
  const valid = new Set(
    templates
      .filter(
        (t) =>
          t.entries.every((e) => codeById.has(String(e.course))) &&
          codeSet(t.entries.map((e) => codeById.get(String(e.course)))) ===
            codeSet(codes),
      )
      .map((t) => String(t.groupSchedule)),
  );
  return [
    ...new Set(
      groups.filter((g) => valid.has(String(g._id))).map((g) => g.groupNumber),
    ),
  ].sort((a, b) => a - b);
};
const context = async (actor) => {
  normal(actor);
  return transaction(async (session) => {
    await expireOpen(session);
    const term = await currentTerm(session),
      schedule = await ownSchedule(actor, term, session);
    const { codes } = await processed(schedule, session);
    const template = schedule.template
      ? await M.ScheduleTemplate.findById(schedule.template)
          .session(session)
          .lean()
      : null;
    return {
      term: {
        id: term._id,
        academicYear: term.academicYear,
        season: term.season,
      },
      swapDeadline: term.swapDeadline,
      canSubmit: new Date() < term.swapDeadline,
      current: {
        ...(await view(schedule, session)),
        tutorial: template?.templateIdentifier ?? null,
      },
      eligibleGroups: await eligibleGroups(
        actor,
        term,
        schedule,
        codes,
        session,
      ),
    };
  });
};
const create = async (actor, desiredGroups) => {
  normal(actor);
  return transaction(async (session) => {
    await expireOpen(session);
    const term = await currentTerm(session);
    beforeDeadline(term);
    const schedule = await ownSchedule(actor, term, session),
      { codes } = await processed(schedule, session);
    if (
      await M.ScheduleSwapRequest.exists({
        student: actor._id,
        status: "OPEN",
      }).session(session)
    )
      fail("You already have an open swap request.", "ACTIVE_SWAP_EXISTS");
    const eligible = await eligibleGroups(
      actor,
      term,
      schedule,
      codes,
      session,
    );
    if (
      !Array.isArray(desiredGroups) ||
      !desiredGroups.length ||
      desiredGroups.some((g) => !eligible.includes(g))
    )
      fail(
        "Select one or more eligible desired groups.",
        "INVALID_DESIRED_GROUP",
        400,
      );
    beforeDeadline(term);
    const [r] = await M.ScheduleSwapRequest.create(
      [
        {
          student: actor._id,
          term: term._id,
          schedule: schedule._id,
          current: snapshot(schedule),
          desiredGroups: [...new Set(desiredGroups)],
          courseCodes: codes,
          expiresAt: term.swapDeadline,
        },
      ],
      { session },
    );
    schedule.workflowStatus = E.NormalWorkflowStatus.SWAP_REQUEST_OPEN;
    await fence(schedule, actor, session);
    return {
      id: r._id,
      status: r.status,
      desiredGroups: r.desiredGroups,
      current: await view(r.current, session),
    };
  });
};
const eligiblePair = async (actor, r, term, own, session) => {
  if (
    !r ||
    r.status !== "OPEN" ||
    !sameId(r.term, term._id) ||
    sameId(r.student, actor._id) ||
    !r.desiredGroups.includes(own?.groupNumber)
  )
    fail("This swap request is no longer eligible.", "SWAP_INELIGIBLE");
  const peer = await M.User.findById(r.student).session(session);
  if (!peer)
    fail("This swap request is no longer eligible.", "SWAP_INELIGIBLE");
  normal(peer);
  const theirs = await M.Schedule.findOne({
    _id: r.schedule,
    student: r.student,
    term: term._id,
  }).session(session);
  const a = await processed(own, session),
    b = await processed(theirs, session);
  if (
    codeSet(a.codes) !== codeSet(b.codes) ||
    codeSet(a.codes) !== codeSet(r.courseCodes) ||
    signature(theirs) !== signature(r.current)
  )
    fail(
      "Schedules or registered subjects no longer match.",
      "SWAP_INELIGIBLE",
    );
  return { theirs, a, b };
};
const listOpen = async (actor) => {
  normal(actor);
  return transaction(async (session) => {
    await expireOpen(session);
    const term = await currentTerm(session);
    if (new Date() >= term.swapDeadline) return [];
    const own = await ownSchedule(actor, term, session);
    try {
      await processed(own, session);
    } catch (e) {
      if (e.code === "SCHEDULE_NOT_PROCESSED") return [];
      throw e;
    }
    const candidates = await M.ScheduleSwapRequest.find({
      term: term._id,
      status: "OPEN",
      student: { $ne: actor._id },
      desiredGroups: own.groupNumber,
    }).session(session);
    const result = [];
    for (const r of candidates) {
      try {
        await eligiblePair(actor, r, term, own, session);
      } catch (e) {
        if (e instanceof AppError) continue;
        throw e;
      }
      // Explicit projection: never return a student, schedule id, or completion identity.
      result.push({
        id: r._id,
        status: r.status,
        desiredGroups: r.desiredGroups,
        current: await view(r.current, session),
      });
    }
    return result;
  });
};
const complete = async (actor, id) => {
  normal(actor);
  return transaction(async (session) => {
    const term = await currentTerm(session);
    beforeDeadline(term);
    const r = await M.ScheduleSwapRequest.findById(id).session(session);
    const own = await ownSchedule(actor, term, session);
    const { theirs, a, b } = await eligiblePair(actor, r, term, own, session);
    const priorOwn = snapshot(own),
      priorTheirs = snapshot(theirs);
    // Exchange every slot, retaining each student's registered Course references,
    // even when catalogue records differ but their course codes are identical.
    const exchange = (recipient, donor, recipientCourses, donorCourses) => {
      const ownCourseByCode = new Map(
        recipient.entries.map((e) => [
          recipientCourses.byId.get(String(e.course)).code,
          e.course,
        ]),
      );
      recipient.entries = donor.entries.map((e) => ({
        ...e,
        course: ownCourseByCode.get(
          donorCourses.byId.get(String(e.course)).code,
        ),
      }));
      recipient.groupNumber = donor.groupNumber;
      recipient.template = donor.template;
      recipient.reservedSlots = [
        ...new Set(
          donor.entries.flatMap((e) =>
            SLOT_FIELDS.map(([f]) => e[f])
              .filter(Boolean)
              .map(String),
          ),
        ),
      ];
      recipient.workflowStatus = E.NormalWorkflowStatus.SWAP_COMPLETED;
    };
    beforeDeadline(term); // Recheck after all eligibility reads, immediately before writes.
    exchange(own, priorTheirs, a, b);
    exchange(theirs, priorOwn, b, a);
    await fence(own, actor, session);
    await fence(theirs, actor, session);
    r.status = "COMPLETED";
    r.completedBy = actor._id;
    r.completedAt = new Date();
    r.counterpart = priorOwn;
    await r.save({ session });
    // The completing student may have their own open request: it is now stale.
    await M.ScheduleSwapRequest.updateMany(
      { student: actor._id, status: "OPEN" },
      { $set: { status: "WITHDRAWN" } },
      { session },
    );
    // Seat counts are unchanged: exactly one student leaves and enters every slot.
    return { id: r._id, status: r.status, current: await view(own, session) };
  });
};
const withdraw = async (actor, id) => {
  normal(actor);
  return transaction(async (session) => {
    await expireOpen(session);
    const r = await M.ScheduleSwapRequest.findOne({
      _id: id,
      student: actor._id,
    }).session(session);
    if (!r) fail("Swap request not found.", "NOT_FOUND", 404);
    if (r.status !== "OPEN")
      fail("Only open requests can be withdrawn.", "SWAP_NOT_OPEN");
    r.status = "WITHDRAWN";
    await r.save({ session });
    const schedule = await M.Schedule.findById(r.schedule).session(session);
    if (schedule?.workflowStatus === E.NormalWorkflowStatus.SWAP_REQUEST_OPEN) {
      schedule.workflowStatus = E.NormalWorkflowStatus.SWAP_WITHDRAWN;
      await fence(schedule, actor, session);
    }
    return { id: r._id, status: r.status };
  });
};
const history = async (actor) => {
  normal(actor);
  return transaction(async (session) => {
    await expireOpen(session);
    const requests = await M.ScheduleSwapRequest.find({
      $or: [{ student: actor._id }, { completedBy: actor._id }],
    })
      .sort({ createdAt: -1 })
      .session(session);
    const result = [];
    for (const r of requests)
      result.push({
        id: r._id,
        term: r.term,
        status: r.status,
        desiredGroups: r.desiredGroups,
        createdAt: r.createdAt,
        completedAt: r.completedAt,
        current: await view(r.current, session),
        counterpart: r.counterpart ? await view(r.counterpart, session) : null,
      });
    return result;
  });
};
module.exports = { context, create, listOpen, complete, withdraw, history };
