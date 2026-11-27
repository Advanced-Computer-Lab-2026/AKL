const { randomUUID } = require("crypto");
const M = require("../models");
const E = require("../models/enums");
const R = require("./extraHoursRules.service");
const { recordTransaction } = require("./walletTransaction.service");
const { assertCoursesUnchanged } = require("./graduationPlanLock.service");
const { notifyStudent, notifyCoordinators } = require("./notification.service");
const { fail, transaction, audit, fence } = R;
const getRequest = async (actor, id, session) => {
  const request = await M.ExtraHoursRequest.findById(id).session(session);
  if (!request) fail("Request not found.", "NOT_FOUND", 404);
  if (actor.role === E.Role.STUDENT) {
    if (
      String(request.student) !== String(actor._id) ||
      request.decision === E.ExtraHoursDecision.PENDING ||
      request.decision === E.ExtraHoursDecision.WITHDRAWN
    )
      fail("Request not found.", "NOT_FOUND", 404);
  } else if (actor.role !== E.Role.ADMINISTRATOR) {
    await R.assertStaff(actor, session);
  }
  return request;
};
const scheduleFor = async (request, session) => {
  const schedule = await M.Schedule.findById(request.schedule).session(session);
  if (
    !schedule ||
    schedule.scheduleType !== E.ScheduleType.ADVISING ||
    schedule.workflowStatus === E.AdvisingWorkflowStatus.PROCESSED
  )
    fail(
      "Reopen the advising schedule before changing extra hours.",
      "INVALID_WORKFLOW_STATE",
    );
  return schedule;
};
const checkQuote = async (request, schedule, session) => {
  const student = await R.studentFor(request.student, session);
  const term = await R.termFor(request.term, session);
  const current = await R.quote(
    student,
    term,
    schedule,
    request.entries,
    session,
  );
  if (
    current.amountCents !== request.amountCents ||
    current.requestedHours !== request.requestedHours ||
    JSON.stringify(
      current.items.map((i) => [String(i.course), i.hours, i.rateCents]).sort(),
    ) !==
      JSON.stringify(
        request.items
          .map((i) => [String(i.course), i.hours, i.rateCents])
          .sort(),
      )
  )
    fail(
      "Course prices or hours changed. Cancel and submit a new request.",
      "QUOTE_CHANGED",
    );
  return current;
};
const create = (actor, body) =>
  transaction(async (session) => {
    await R.assertStaff(actor, session);
    if (actor.role !== E.Role.ADVISOR)
      fail("Only advisors submit extra-hours requests.", "FORBIDDEN", 403);
    const student = await R.studentFor(body.studentId, session);
    R.assertAssignedAdvisor(actor, student);
    const term = await R.termFor(body.termId, session);
    const schedule = await M.Schedule.findOne({
      student: student._id,
      term: term._id,
      scheduleType: E.ScheduleType.ADVISING,
    }).session(session);
    if (
      !schedule ||
      ![
        E.AdvisingWorkflowStatus.DRAFT,
        E.AdvisingWorkflowStatus.REOPENED,
      ].includes(schedule.workflowStatus)
    )
      fail("Create or reopen a draft first.", "INVALID_WORKFLOW_STATE");
    const quoted = await R.quote(
      student,
      term,
      schedule,
      body.entries,
      session,
    );
    if (quoted.requestedHours !== body.requestedHours)
      fail(
        `Requested hours must equal the selected courses: ${quoted.requestedHours}.`,
        "HOURS_MISMATCH",
        400,
      );
    const request = new M.ExtraHoursRequest({
      student: student._id,
      term: term._id,
      schedule: schedule._id,
      requestedBy: actor._id,
      ...quoted,
    });
    await audit(actor, request, "SUBMITTED", body.note, session);
    await request.save({ session });
    await fence(schedule, actor, session);
    await notifyCoordinators({
      type: E.NotificationType.EXTRA_HOURS_ACTION_REQUIRED,
      title: "Extra-hours request requires action",
      message: `${student.fullName} (${student.studentProfile?.studentId}) has a pending request for ${request.requestedHours} extra credit hour(s).`,
      related: { model: E.RelatedModel.EXTRA_HOURS_REQUEST, id: request._id },
      session,
    });
    return request;
  });
const decide = (actor, id, body) =>
  transaction(async (session) => {
    if (actor.role !== E.Role.COORDINATOR)
      fail("Coordinator access required.", "FORBIDDEN", 403);
    const request = await getRequest(actor, id, session);
    if (request.decision !== E.ExtraHoursDecision.PENDING)
      fail("Only pending requests can be decided.");
    const schedule = await scheduleFor(request, session);
    if (body.decision === E.ExtraHoursDecision.APPROVED) {
      Object.assign(request, await checkQuote(request, schedule, session));
      request.settlementStatus = E.SettlementStatus.AWAITING_PAYMENT_CHOICE;
    } else request.open = false;
    request.decision = body.decision;
    request.decisionBy = actor._id;
    request.responseNote = body.note;
    await audit(actor, request, body.decision, body.note, session);
    await request.save({ session });
    await fence(schedule, actor, session);
    await notifyStudent({
      studentId: request.student,
      studentType: E.StudentType.ADVISING,
      type: E.NotificationType.EXTRA_HOURS_DECIDED,
      title:
        body.decision === E.ExtraHoursDecision.APPROVED
          ? "Extra-hours request approved"
          : "Extra-hours request rejected",
      message:
        body.decision === E.ExtraHoursDecision.APPROVED
          ? `Your request for ${request.requestedHours} extra credit hour(s) has been approved. Choose a payment or settlement method to activate your courses.`
          : `Your request for ${request.requestedHours} extra credit hour(s) was rejected${body.note ? `: ${body.note}` : "."}`,
      related: { model: E.RelatedModel.EXTRA_HOURS_REQUEST, id: request._id },
      session,
    });
    return request;
  });
const withdraw = (actor, id) =>
  transaction(async (session) => {
    const request = await getRequest(actor, id, session);
    if (
      actor.role !== E.Role.ADVISOR ||
      String(request.requestedBy) !== String(actor._id)
    )
      fail("Only the requesting advisor can withdraw.", "FORBIDDEN", 403);
    if (request.decision !== E.ExtraHoursDecision.PENDING)
      fail("Only a pending request can be withdrawn.");
    request.decision = E.ExtraHoursDecision.WITHDRAWN;
    request.open = false;
    await audit(actor, request, "WITHDRAWN", undefined, session);
    await request.save({ session });
    const schedule = await scheduleFor(request, session);
    await fence(schedule, actor, session);
    return request;
  });
/** Shared transaction for wallet/deferred/verified gateway completion. */
const activate = async (actor, request, method, session, gatewayReference) => {
  const existing = await M.ExtraHoursSettlement.findOne({
    request: request._id,
  }).session(session);
  if (existing) {
    if (existing.method !== method)
      fail("This request has already been settled another way.");
    return existing;
  }
  if (request.decision !== E.ExtraHoursDecision.APPROVED)
    fail("Coordinator approval is required.");
  if (
    request.settlementStatus === E.SettlementStatus.PROCESSING &&
    method !== E.SettlementOption.GATEWAY
  )
    fail(
      "Finish or cancel the gateway checkout before choosing another method.",
    );
  const schedule = await scheduleFor(request, session);
  await checkQuote(request, schedule, session);
  const settlement = new M.ExtraHoursSettlement({
    request: request._id,
    student: request.student,
    method,
    status:
      method === E.SettlementOption.INSTALLMENT
        ? E.SettlementStatus.DEFERRED
        : E.SettlementStatus.PAID,
    amountCents: request.amountCents,
    reference: gatewayReference || randomUUID(),
    settledAt: new Date(),
  });
  if (method === E.SettlementOption.WALLET) {
    const tx = await recordTransaction({
      studentId: request.student,
      type: E.WalletTxType.PAYMENT_DEBIT,
      amount: (request.amountCents / 100).toFixed(2),
      related: { model: E.RelatedModel.PAYMENT, id: settlement._id },
      session,
    });
    settlement.walletTransaction = tx.id;
  }
  if (method === E.SettlementOption.INSTALLMENT) {
    const installment = await M.UniversityInstallment.findOne({
      student: request.student,
      status: E.InstallmentStatus.OPEN,
      dueDate: { $gt: new Date() },
    })
      .sort({ dueDate: 1, _id: 1 })
      .session(session);
    if (!installment)
      fail(
        "No future university installment is configured for this student.",
        "NO_NEXT_INSTALLMENT",
      );
    settlement.installment = installment._id;
    settlement.installmentReference = installment.reference;
    settlement.dueDate = installment.dueDate;
  }
  request.settlementOption = method;
  request.settlementStatus = settlement.status;
  request.activatedAt = new Date();
  request.open = false;
  // Courses already ticked in the draft stay as they are (their seats are
  // held from the draft save); only the others are added.
  const inDraft = new Set(schedule.entries.map((e) => String(e.course)));
  const added = request.entries.filter((e) => !inDraft.has(String(e.course)));
  request.activatedCourses = added.map((entry) => entry.course);
  // A submitted or accepted graduation plan fixes this term's courses.
  await assertCoursesUnchanged(schedule.student, schedule.entries, [...schedule.entries, ...added], session);
  schedule.entries.push(...added.map((e) => e.toObject()));
  // The added courses' slots take their seats like any assigned draft slot.
  await R.holdSeats(schedule, R.ids(added), session, added);
  schedule.workflowStatus = E.AdvisingWorkflowStatus.DRAFT;
  schedule.readyForReviewAt = undefined;
  schedule.readyForReviewBy = undefined;
  await audit(actor, request, settlement.status, undefined, session);
  await settlement.save({ session });
  await request.save({ session });
  await fence(schedule, actor, session);
  const formattedEgp = (request.amountCents / 100).toFixed(2);
  if (settlement.status === E.SettlementStatus.DEFERRED) {
    await notifyStudent({
      studentId: request.student,
      studentType: E.StudentType.ADVISING,
      type: E.NotificationType.CHARGE_DEFERRED,
      title: "Extra-hours charge deferred",
      message: `Your extra-hours charge of ${formattedEgp} EGP has been deferred to university installment ${settlement.installmentReference || ""}.`.trim(),
      related: { model: E.RelatedModel.PAYMENT, id: settlement._id },
      session,
    });
  } else {
    await notifyStudent({
      studentId: request.student,
      studentType: E.StudentType.ADVISING,
      type: E.NotificationType.PAYMENT_COMPLETED,
      title: "Extra-hours payment completed",
      message: `Your payment of ${formattedEgp} EGP for ${request.requestedHours} extra credit hour(s) was completed via ${method === E.SettlementOption.WALLET ? "student wallet" : "payment gateway"}.`,
      related: { model: E.RelatedModel.PAYMENT, id: settlement._id },
      session,
    });
  }
  return settlement;
};
const settle = (actor, id, method) =>
  transaction(async (session) => {
    if (actor.role !== E.Role.STUDENT)
      fail("Only the student chooses settlement.", "FORBIDDEN", 403);
    const request = await getRequest(actor, id, session);
    return activate(actor, request, method, session);
  });
const cancel = (actor, id, note) =>
  transaction(async (session) => {
    if (actor.role !== E.Role.COORDINATOR)
      fail("Coordinator access required.", "FORBIDDEN", 403);
    const request = await getRequest(actor, id, session);
    if (request.decision === E.ExtraHoursDecision.CANCELLED) return request;
    if (
      request.decision !== E.ExtraHoursDecision.APPROVED ||
      request.settlementStatus === E.SettlementStatus.PROCESSING
    )
      fail(
        "Only approved requests without a live gateway checkout can be cancelled.",
      );
    const schedule = await scheduleFor(request, session);
    const settlement = await M.ExtraHoursSettlement.findOne({
      request: request._id,
    }).session(session);
    if (settlement && ![
      E.SettlementStatus.PAID,
      E.SettlementStatus.DEFERRED,
    ].includes(settlement.status)) {
      settlement.status = E.SettlementStatus.CANCELLED;
      await settlement.save({ session });
    }
    const removed = new Set(
      (request.activatedCourses ??
        request.entries.map((entry) => entry.course)
      ).map(String),
    );
    await R.releaseSeats(
      schedule,
      R.ids(schedule.entries.filter((e) => removed.has(String(e.course)))),
      session,
    );
    schedule.entries = schedule.entries.filter(
      (e) => !removed.has(String(e.course)),
    );
    schedule.workflowStatus = E.AdvisingWorkflowStatus.DRAFT;
    schedule.readyForReviewAt = undefined;
    schedule.readyForReviewBy = undefined;
    request.decision = E.ExtraHoursDecision.CANCELLED;
    request.settlementStatus =
      settlement?.status || E.SettlementStatus.CANCELLED;
    request.open = false;
    await audit(actor, request, request.settlementStatus, note, session);
    await request.save({ session });
    await fence(schedule, actor, session);
    const reversalPending =
      settlement &&
      [E.SettlementStatus.PAID, E.SettlementStatus.DEFERRED].includes(
        settlement.status,
      );
    await notifyStudent({
      studentId: request.student,
      studentType: E.StudentType.ADVISING,
      type: E.NotificationType.EXTRA_HOURS_DECIDED,
      title: "Extra-hours request cancelled",
      message: `Your approved extra-hours request was cancelled and its extra courses were removed from the draft schedule${reversalPending ? ". Finance will reverse the associated charge." : ""}${note ? `: ${note}` : "."}`,
      related: { model: E.RelatedModel.EXTRA_HOURS_REQUEST, id: request._id },
      session,
    });
    return request;
  });
const reverseCancelled = (actor, id, note) =>
  transaction(async (session) => {
    if (![E.Role.COORDINATOR, E.Role.ADMINISTRATOR].includes(actor.role))
      fail("Coordinator or administrator access required.", "FORBIDDEN", 403);
    const request = await M.ExtraHoursRequest.findById(id).session(session);
    if (!request) fail("Request not found.", "NOT_FOUND", 404);
    const settlement = await M.ExtraHoursSettlement.findOne({
      request: request._id,
    }).session(session);
    if (request.decision !== E.ExtraHoursDecision.CANCELLED || !settlement)
      fail("Only cancelled requests with a settled charge can be reversed.");
    if (
      settlement.status === E.SettlementStatus.REFUNDED ||
      settlement.status === E.SettlementStatus.CANCELLED
    )
      return settlement;

    if (
      settlement.status === E.SettlementStatus.PAID &&
      [E.SettlementOption.WALLET, E.SettlementOption.GATEWAY].includes(
        settlement.method,
      )
    ) {
      await recordTransaction({
        studentId: request.student,
        type: E.WalletTxType.REFUND_CREDIT,
        amount: (settlement.amountCents / 100).toFixed(2),
        related: { model: E.RelatedModel.PAYMENT, id: settlement._id },
        session,
      });
      settlement.status = E.SettlementStatus.REFUNDED;
    } else if (
      settlement.status === E.SettlementStatus.DEFERRED &&
      settlement.method === E.SettlementOption.INSTALLMENT
    ) {
      settlement.status = E.SettlementStatus.CANCELLED;
    } else {
      fail("This cancelled request has no reversible charge.");
    }

    settlement.reversedAt = new Date();
    request.settlementStatus = settlement.status;
    await audit(
      actor,
      request,
      settlement.status === E.SettlementStatus.REFUNDED
        ? "REFUNDED"
        : "DEFERRED_CHARGE_CANCELLED",
      note,
      session,
    );
    await settlement.save({ session });
    await request.save({ session });

    if (settlement.status === E.SettlementStatus.REFUNDED) {
      const formattedRefund = (settlement.amountCents / 100).toFixed(2);
      await notifyStudent({
        studentId: request.student,
        studentType: E.StudentType.ADVISING,
        type: E.NotificationType.REFUND_ISSUED,
        title: "Refund credited to wallet",
        message: `A refund of ${formattedRefund} EGP has been credited to your student wallet.`,
        related: { model: E.RelatedModel.PAYMENT, id: settlement._id },
        session,
      });
    } else {
      await notifyStudent({
        studentId: request.student,
        studentType: E.StudentType.ADVISING,
        type: E.NotificationType.EXTRA_HOURS_DECIDED,
        title: "Deferred charge cancelled",
        message: `The deferred extra-hours charge of ${(settlement.amountCents / 100).toFixed(2)} EGP has been removed from your next installment. No wallet credit was made.`,
        related: {
          model: E.RelatedModel.EXTRA_HOURS_REQUEST,
          id: request._id,
        },
        session,
      });
    }
    return settlement;
  });
const list = async (actor, query) => {
  if (
    actor.role !== E.Role.STUDENT &&
    actor.role !== E.Role.ADMINISTRATOR
  )
    await R.assertStaff(actor);
  const filter = {};
  if (actor.role === E.Role.STUDENT) {
    filter.student = actor._id;
    filter.decision = {
      $nin: [E.ExtraHoursDecision.PENDING, E.ExtraHoursDecision.WITHDRAWN],
    };
  }
  if (query.student) {
    if (filter.student && String(filter.student) !== String(query.student))
      return {
        data: [],
        meta: { page: query.page, limit: query.limit, total: 0 },
      };
    filter.student = query.student;
  }
  if (query.studentId) {
    // Any part of the ID matches, so "9000" finds 99-90001 and 99-90002.
    const pattern = query.studentId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const students = await M.User.find({
      "studentProfile.studentId": { $regex: pattern },
    }).select("_id");
    const ids = students
      .map((student) => student._id)
      .filter((id) => !filter.student || String(id) === String(filter.student));
    if (ids.length === 0)
      return {
        data: [],
        meta: { page: query.page, limit: query.limit, total: 0 },
      };
    filter.student = { $in: ids };
  }
  if (query.course) {
    // Part of any course's code or name, ignoring case.
    const pattern = new RegExp(
      query.course.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i",
    );
    filter.items = {
      $elemMatch: { $or: [{ code: pattern }, { name: pattern }] },
    };
  }
  for (const key of [
    "requestedBy",
    "settlementOption",
    "settlementStatus",
    "term",
  ])
    if (query[key]) {
      if (Array.isArray(query[key])) {
        filter[key] = query[key].length === 1 ? query[key][0] : { $in: query[key] };
      } else {
        filter[key] = query[key];
      }
    }
  if (query.decision) {
    const decisions = Array.isArray(query.decision) ? query.decision : [query.decision];
    if (actor.role === E.Role.STUDENT) {
      const allowed = decisions.filter(
        (d) => ![E.ExtraHoursDecision.PENDING, E.ExtraHoursDecision.WITHDRAWN].includes(d),
      );
      if (allowed.length === 0) {
        return {
          data: [],
          meta: { page: query.page, limit: query.limit, total: 0 },
        };
      }
      filter.decision = allowed.length === 1 ? allowed[0] : { $in: allowed };
    } else {
      filter.decision = decisions.length === 1 ? decisions[0] : { $in: decisions };
    }
  }
  const total = await M.ExtraHoursRequest.countDocuments(filter);
  const data = await M.ExtraHoursRequest.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip((query.page - 1) * query.limit)
    .limit(query.limit)
    .populate("student", "fullName email studentProfile.studentId")
    .populate("requestedBy", "fullName email")
    .populate("decisionBy", "fullName email")
    .lean();
  return { data, meta: { page: query.page, limit: query.limit, total } };
};
const detail = async (actor, id) => {
  const request = await getRequest(actor, id);
  const settlement = await M.ExtraHoursSettlement.findOne({
    request: id,
  }).lean();
  const attempts = await M.GatewayAttempt.find({ request: id })
    .select("-checkoutUrl")
    .sort({ createdAt: -1 })
    .lean();
  return { request, settlement, attempts };
};
module.exports = {
  create,
  decide,
  withdraw,
  settle,
  cancel,
  reverseCancelled,
  list,
  detail,
  getRequest,
  activate,
  checkQuote,
  scheduleFor,
};
