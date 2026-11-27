const M = require("../models");
const { createHash } = require("node:crypto");
const { parseTutorial, tutorialNumberOf, tutorialGroupNumberOf, resolveTutorialGroupNumber, invalidateOpenRequests } = require("./tutorialSwapState.service");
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
    fail("Only normal students can swap tutorials.", "FORBIDDEN", 403);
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
  tutorialNumber: s.tutorialNumber,
  tutorialGroupNumber: tutorialGroupNumberOf(s),
  template: s.template,
  entries: s.entries.map((e) => (e.toObject ? e.toObject() : { ...e })),
});
const signature = (s) =>
  JSON.stringify({
    group: s.groupNumber,
    tutorial: s.tutorialNumber,
    tutorialGroup: tutorialGroupNumberOf(s),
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
  // A legacy group request must never become a tutorial request implicitly.
  await M.ScheduleSwapRequest.updateMany(
    { status: "OPEN", $or: [
      { "current.tutorialNumber": { $exists: false } },
      { "desiredTutorialAssignments.0": { $exists: false } },
    ] },
    { $set: { status: "WITHDRAWN", invalidationReason: "This group-swap or tutorial-only request did not specify an exact group and tutorial. Create a new request." } },
    { session },
  );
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
  schedule.tutorialNumber = await tutorialNumberOf(schedule, session);
  schedule.tutorialGroupNumber = await resolveTutorialGroupNumber(schedule, session);
  if (!schedule.tutorialNumber)
    fail("A confirmed tutorial number is required.", "SCHEDULE_NOT_PROCESSED");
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
  const tutorialNumber = await tutorialNumberOf(s, session);
  const tutorialGroupNumber = await resolveTutorialGroupNumber(s, session);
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
    groupNumber: tutorialGroupNumber,
    lectureGroupNumber: s.groupNumber,
    tutorialNumber,
    tutorial: tutorialNumber === null ? null : String(tutorialNumber),
    ...buildEntriesView(s.entries, {
      courseById: new Map(courses.map((c) => [String(c._id), c])),
      slotById: new Map(slots.map((s) => [String(s._id), s])),
    }),
  };
};
const ownSchedule = (actor, term, session) =>
  M.Schedule.findOne({ student: actor._id, term: term._id }).session(session);
// Preserve subjects, lecture group, lectures and labs. Only tutorial seats move.
const tutorialEntries = (recipient, donor, recipientCourses, donorCourses) => {
  const byCode = new Map(donor.entries.map((entry) => [
    donorCourses.byId.get(String(entry.course)).code, entry,
  ]));
  return recipient.entries.map((entry) => {
    const other = byCode.get(recipientCourses.byId.get(String(entry.course)).code);
    if (!other || !sameId(entry.offering, other.offering))
      fail("These tutorials use incompatible course offerings.", "SWAP_INELIGIBLE");
    return {
      ...(entry.toObject ? entry.toObject() : entry),
      tutorialSlot: other.tutorialSlot ?? undefined,
      tutorialSlot2: other.tutorialSlot2 ?? undefined,
    };
  });
};
// Requests may name any published tutorial this term except the student's own.
// Course/slot compatibility is enforced for actual available pairs and confirmation.
const tutorialGroups = async (term, schedule, session) => {
  const groups = await M.GroupSchedule.find({ term: term._id }).session(session).lean();
  const groupById = new Map(groups.map((group) => [String(group._id), group.groupNumber]));
  const templates = await M.ScheduleTemplate.find({
    term: term._id, publicationStatus: "PUBLISHED",
    groupSchedule: { $in: groups.map((group) => group._id) },
  }).session(session).lean();
  const grouped = new Map();
  for (const template of templates) {
    const number = parseTutorial(template.templateIdentifier);
    const groupNumber = groupById.get(String(template.groupSchedule));
    if (!number || (number === schedule.tutorialNumber && groupNumber === tutorialGroupNumberOf(schedule))) continue;
    if (!grouped.has(groupNumber)) grouped.set(groupNumber, new Set());
    grouped.get(groupNumber).add(number);
  }
  return [...grouped].sort(([a], [b]) => a - b).map(([groupNumber, numbers]) => ({
    groupNumber, tutorials: [...numbers].sort((a, b) => a - b),
  }));
};
const tutorialNumbers = (groups) => [...new Set(groups.flatMap((group) => group.tutorials))].sort((a, b) => a - b);
const context = async (actor) => {
  normal(actor);
  return transaction(async (session) => {
    await expireOpen(session);
    const term = await currentTerm(session),
      schedule = await ownSchedule(actor, term, session);
    await processed(schedule, session);
    const eligibleTutorialGroups = await tutorialGroups(term, schedule, session);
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
      },
      eligibleTutorialGroups,
      eligibleTutorials: tutorialNumbers(eligibleTutorialGroups),
    };
  });
};
const create = async (actor, desiredTutorials) => {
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
    const available = (await tutorialGroups(term, schedule, session)).flatMap((group) =>
      group.tutorials.map((tutorialNumber) => ({ groupNumber: group.groupNumber, tutorialNumber })));
    const matches = (target, option) => target && typeof target === "object" &&
      target.groupNumber === option.groupNumber && target.tutorialNumber === option.tutorialNumber;
    if (!Array.isArray(desiredTutorials) || !desiredTutorials.length ||
      desiredTutorials.some((target) => !available.some((option) => matches(target, option))))
      fail("Select a published tutorial other than your current group and tutorial.", "INVALID_DESIRED_TUTORIAL", 400);
    // All callers must name exact pairs. A tutorial number never selects other groups.
    const desiredTutorialAssignments = [...new Map(desiredTutorials.flatMap((target) =>
      available.filter((option) => matches(target, option)))
      .map((target) => [target.groupNumber + ":" + target.tutorialNumber, target])).values()];
    beforeDeadline(term);
    const [r] = await M.ScheduleSwapRequest.create(
      [
        {
          student: actor._id,
          term: term._id,
          schedule: schedule._id,
          current: snapshot(schedule),
          desiredTutorials: [...new Set(desiredTutorialAssignments.map((target) => target.tutorialNumber))],
          desiredTutorialAssignments,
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
      desiredTutorials: r.desiredTutorials,
      desiredTutorialAssignments: r.desiredTutorialAssignments,
      current: await view(r.current, session),
    };
  });
};
const eligiblePair = async (actor, r, term, own, session) => {
  if (own) {
    own.tutorialNumber = await tutorialNumberOf(own, session);
    own.tutorialGroupNumber = await resolveTutorialGroupNumber(own, session);
  }
  if (
    !r ||
    r.status !== "OPEN" ||
    !sameId(r.term, term._id) ||
    sameId(r.student, actor._id) ||
    !r.desiredTutorialAssignments?.some((target) =>
      target.groupNumber === tutorialGroupNumberOf(own) && target.tutorialNumber === own?.tutorialNumber)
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
  r.current.tutorialGroupNumber = await resolveTutorialGroupNumber(r.current, session);
  if (
    codeSet(a.codes) !== codeSet(b.codes) ||
    codeSet(a.codes) !== codeSet(r.courseCodes) ||
    signature(theirs) !== signature(r.current) ||
    (own.tutorialNumber === theirs.tutorialNumber && tutorialGroupNumberOf(own) === tutorialGroupNumberOf(theirs))
  )
    fail(
      "Schedules or registered subjects no longer match.",
      "SWAP_INELIGIBLE",
    );
  const nextOwn = { ...own.toObject(), tutorialNumber: theirs.tutorialNumber, tutorialGroupNumber: tutorialGroupNumberOf(theirs),
    entries: tutorialEntries(own, theirs, a, b) };
  const nextTheirs = { ...theirs.toObject(), tutorialNumber: own.tutorialNumber, tutorialGroupNumber: tutorialGroupNumberOf(own),
    entries: tutorialEntries(theirs, own, b, a) };
  await processed(nextOwn, session);
  await processed(nextTheirs, session);
  return { theirs, a, b, nextOwn, nextTheirs };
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
      desiredTutorialAssignments: { $elemMatch: {
        groupNumber: tutorialGroupNumberOf(own), tutorialNumber: own.tutorialNumber,
      } },
      ignoredBy: { $ne: actor._id },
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
        desiredTutorials: r.desiredTutorials,
      desiredTutorialAssignments: r.desiredTutorialAssignments,
        current: await view(r.current, session),
      });
    }
    return result;
  });
};
const comparisonVersion = (r, own, theirs) => createHash("sha256")
  .update(JSON.stringify([String(r._id), signature(own), own.requestRevision,
    signature(theirs), theirs.requestRevision])).digest("hex");
const compare = async (actor, id) => {
  normal(actor);
  return transaction(async (session) => {
    const term = await currentTerm(session);
    beforeDeadline(term);
    const r = await M.ScheduleSwapRequest.findById(id).session(session);
    const own = await ownSchedule(actor, term, session);
    const { theirs } = await eligiblePair(actor, r, term, own, session);
    return { id: r._id, mine: await view(own, session),
      theirs: await view(theirs, session), comparisonVersion: comparisonVersion(r, own, theirs) };
  });
};
/**
 * The checks made immediately before a swap completes (Req 39), one by one and without
 * writing anything, so the student can see each pass before confirming. `complete` still
 * revalidates all of it atomically, so this is a preview, never the authority.
 */
const verify = async (actor, id) => {
  normal(actor);
  return transaction(async (session) => {
    const term = await currentTerm(session);
    const r = await M.ScheduleSwapRequest.findById(id).session(session);
    const own = await ownSchedule(actor, term, session);
    const check = async (key, label, run, message) => {
      try {
        return { key, label, passed: (await run()) === true, message };
      } catch (err) {
        if (err instanceof AppError) return { key, label, passed: false, message: err.message };
        throw err;
      }
    };
    if (own) {
      own.tutorialNumber = await tutorialNumberOf(own, session);
      own.tutorialGroupNumber = await resolveTutorialGroupNumber(own, session);
    }
    let a = null;
    let b = null;
    const theirs = r
      ? await M.Schedule.findOne({ _id: r.schedule, student: r.student, term: term._id }).session(session)
      : null;
    const checks = [
      await check("deadline", "The swap deadline has not passed", async () => new Date() < term.swapDeadline,
        "The swap deadline has passed."),
      await check("status", "The request is still open", async () => r?.status === "OPEN",
        "This request is no longer open."),
      await check("membership", "Your group and tutorial are among the requester's desired options", async () =>
        Boolean(r) && !sameId(r.student, actor._id) &&
        Boolean(r.desiredTutorialAssignments?.some((target) =>
          target.groupNumber === tutorialGroupNumberOf(own) && target.tutorialNumber === own?.tutorialNumber)),
        "Your group and tutorial are not among this request's desired options."),
      await check("term", "Both schedules are in the current term", async () =>
        Boolean(r) && sameId(r.term, term._id) && Boolean(own) && sameId(own.term, term._id),
        "This request or your schedule belongs to another term."),
      await check("processed", "Both students' schedules are processed", async () => {
        a = await processed(own, session);
        b = await processed(theirs, session);
        return true;
      }, "Both students must have processed schedules."),
      await check("subjects", "Both students have exactly the same registered subjects", async () =>
        Boolean(a && b && r) && codeSet(a.codes) === codeSet(b.codes) && codeSet(a.codes) === codeSet(r.courseCodes),
        "The two students no longer have exactly the same registered subjects."),
    ];
    return { passed: checks.every((item) => item.passed), checks };
  });
};
const ignore = async (actor, id) => {
  normal(actor);
  return transaction(async (session) => {
    const term = await currentTerm(session);
    beforeDeadline(term);
    const r = await M.ScheduleSwapRequest.findById(id).session(session);
    const own = await ownSchedule(actor, term, session);
    await eligiblePair(actor, r, term, own, session);
    await M.ScheduleSwapRequest.updateOne({ _id: r._id, status: "OPEN" },
      { $addToSet: { ignoredBy: actor._id } }, { session });
    return { ignored: true };
  });
};
const complete = async (actor, id, version) => {
  normal(actor);
  return transaction(async (session) => {
    const term = await currentTerm(session);
    beforeDeadline(term);
    const r = await M.ScheduleSwapRequest.findById(id).session(session);
    const own = await ownSchedule(actor, term, session);
    const { theirs, nextOwn, nextTheirs } = await eligiblePair(actor, r, term, own, session);
    if (version !== comparisonVersion(r, own, theirs))
      fail("The schedules changed. Compare the latest schedules before confirming.", "SWAP_PREVIEW_CHANGED");
    const priorOwn = snapshot(own);
    beforeDeadline(term);
    for (const [recipient, next] of [[own, nextOwn], [theirs, nextTheirs]]) {
      recipient.entries = next.entries;
      recipient.tutorialNumber = next.tutorialNumber;
      recipient.tutorialGroupNumber = next.tutorialGroupNumber;
      recipient.reservedSlots = [...new Set(next.entries.flatMap((entry) =>
        SLOT_FIELDS.map(([field]) => entry[field]).filter(Boolean).map(String)))];
      recipient.workflowStatus = E.NormalWorkflowStatus.SWAP_COMPLETED;
      await fence(recipient, actor, session);
    }
    r.status = "COMPLETED";
    r.completedBy = actor._id;
    r.completedAt = new Date();
    r.counterpart = priorOwn;
    await r.save({ session });
    await invalidateOpenRequests([actor._id, r.student], term._id,
      "A student involved in this request completed another tutorial swap.", session, r._id);
    // Every tutorial seat is exchanged one-for-one; lecture/lab seats never move.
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
        desiredTutorials: r.desiredTutorials,
      desiredTutorialAssignments: r.desiredTutorialAssignments,
        invalidationReason: r.invalidationReason ?? null,
        createdAt: r.createdAt,
        completedAt: r.completedAt,
        current: await view(r.current, session),
        counterpart: r.counterpart ? await view(r.counterpart, session) : null,
      });
    return result;
  });
};
module.exports = { context, create, listOpen, compare, verify, ignore, complete, withdraw, history };
