/**
 * @file seedStudentNotifications.js
 * @description Idempotently seeds domain records and student-type-scoped
 * notifications for:
 *   - sara.ahmed@student.guc.edu.eg (NORMAL): open & completed group-based schedule swaps
 *   - youssef.ali@student.guc.edu.eg (ADVISING): advising schedule review,
 *     slot-change decision, schedule processed & reopened, extra-hours decision,
 *     payment completed, charge deferred, refund issued, graduation-plan decision,
 *     and exit-exam decision.
 *
 * Safe to run standalone (`npm run seed:notifications`) or from `npm run seed`:
 * preserves existing documents and deduplicates notifications via `dedupeKey`.
 */

const mongoose = require("mongoose");
const env = require("../config/env");
const connectDB = require("../config/db");
const M = require("../models");
const E = require("../models/enums");
const {
  notifyAdvisor,
  notifyStudent,
} = require("../services/notification.service");

const REQUIRED_DB_NAME_PART = "test";

const upsertSeedNotification = async ({
  studentId,
  type,
  title,
  message,
  related,
  dedupeKey,
}) => {
  const existing = await M.Notification.findOne({ dedupeKey }).lean();
  if (existing) return { created: false, notification: existing };

  const created = await notifyStudent({
    studentId,
    type,
    title,
    message,
    related,
    dedupeKey,
  });
  return { created: Boolean(created), notification: created };
};

const upsertAdvisorSeedNotification = async ({
  advisorId,
  type,
  title,
  message,
  related,
  dedupeKey,
}) => {
  const existing = await M.Notification.findOne({ dedupeKey }).lean();
  if (existing) return { created: false, notification: existing };

  const created = await notifyAdvisor({
    advisorId,
    type,
    title,
    message,
    related,
    dedupeKey,
  });
  return { created: Boolean(created), notification: created };
};

const upsertCoordinatorSeedNotification = async ({
  coordinatorId,
  type,
  title,
  message,
  related,
  dedupeKey,
}) => {
  const existing = await M.Notification.findOne({ dedupeKey }).lean();
  if (existing) return { created: false, notification: existing };

  const created = await M.Notification.create({
    recipient: coordinatorId,
    type,
    title,
    message,
    ...(related ? { related } : {}),
    dedupeKey,
  });
  return { created: Boolean(created), notification: created };
};

const seedNormalStudentNotifications = async ({ sara, term, saraSchedule }) => {
  if (!sara || !term || !saraSchedule || !saraSchedule.entries?.length) {
    console.warn(
      "[seedStudentNotifications] Skipping Sara Ahmed:",
      !sara
        ? "user sara.ahmed@student.guc.edu.eg not found"
        : !term
          ? "no AcademicTerm found"
          : "no Schedule with entries found for Sara",
    );
    return { created: 0, existing: 0 };
  }

  const courseDocs = await M.Course.find({
    _id: { $in: saraSchedule.entries.map((e) => e.course) },
  })
    .select("code")
    .lean();
  const courseCodes = courseDocs.map((c) => c.code);
  const snapshotBase = {
    groupNumber: 1,
    tutorialNumber: 1,
    tutorialGroupNumber: 1,
    entries: saraSchedule.entries.map((e) => ({
      offering: e.offering,
      course: e.course,
      lectureSlot: e.lectureSlot,
      tutorialSlot: e.tutorialSlot,
      labSlot: e.labSlot,
    })),
  };

  let completedSwap = await M.ScheduleSwapRequest.findOne({
    student: sara._id,
    status: "COMPLETED",
  });
  if (!completedSwap) {
    completedSwap = await M.ScheduleSwapRequest.create({
      student: sara._id,
      term: term._id,
      schedule: saraSchedule._id,
      current: snapshotBase,
      desiredTutorials: [3],
      desiredTutorialAssignments: [{ groupNumber: 1, tutorialNumber: 3 }],
      courseCodes,
      status: "COMPLETED",
      expiresAt: new Date(Date.now() + 7 * 86400000),
      completedBy: sara._id,
      counterpart: { ...snapshotBase, tutorialNumber: 3, tutorialGroupNumber: 3 },
      completedAt: new Date(Date.now() - 86400000),
    });
  }

  let openSwap = await M.ScheduleSwapRequest.findOne({
    student: sara._id,
    status: "OPEN",
  });
  if (!openSwap) {
    openSwap = await M.ScheduleSwapRequest.create({
      student: sara._id,
      term: term._id,
      schedule: saraSchedule._id,
      current: snapshotBase,
      desiredTutorials: [2],
      desiredTutorialAssignments: [{ groupNumber: 1, tutorialNumber: 2 }],
      courseCodes,
      status: "OPEN",
      expiresAt: new Date(Date.now() + 7 * 86400000),
    });
  }

  const items = [
    {
      type: E.NotificationType.SWAP_COMPLETED,
      title: "Schedule swap completed",
      message:
        "Your group-based schedule swap to group 1 (Tutorial 3) is complete.",
      related: { model: E.RelatedModel.SWAP_REQUEST, id: completedSwap._id },
      dedupeKey: "seed:sara:SWAP_COMPLETED",
    },
    {
      type: E.NotificationType.SWAP_REQUEST_OPEN,
      title: "Schedule swap request open",
      message:
        "Your request to swap to group 1 (Tutorial 2) is now open and awaiting a matching swap.",
      related: { model: E.RelatedModel.SWAP_REQUEST, id: openSwap._id },
      dedupeKey: "seed:sara:SWAP_REQUEST_OPEN",
    },
  ];

  let created = 0;
  let existing = 0;
  for (const item of items) {
    const res = await upsertSeedNotification({
      studentId: sara._id,
      ...item,
    });
    if (res.created) created += 1;
    else existing += 1;
  }

  return { created, existing };
};

const ensureExtraHoursCase = async ({
  youssef,
  advisor,
  coordinator,
  term,
  youssefSchedule,
  course,
  reference,
  settlementOption,
  settlementStatus,
  wallet,
}) => {
  let settlement = await M.ExtraHoursSettlement.findOne({ reference });
  if (settlement) {
    const reqDoc = await M.ExtraHoursRequest.findById(settlement.request);
    return { request: reqDoc, settlement };
  }

  const firstEntry = youssefSchedule.entries[0];
  const reqDoc = await M.ExtraHoursRequest.create({
    student: youssef._id,
    term: term._id,
    schedule: youssefSchedule._id,
    requestedBy: advisor._id,
    entries: [
      {
        offering: firstEntry.offering,
        course: firstEntry.course,
        lectureSlot: firstEntry.lectureSlot,
        tutorialSlot: firstEntry.tutorialSlot,
        labSlot: firstEntry.labSlot,
      },
    ],
    items: [
      {
        course: course._id,
        code: course.code,
        name: course.name,
        hours: course.creditHours || 4,
        repeated: false,
        rateCents: 37500,
        amountCents: 150000,
      },
    ],
    requestedHours: course.creditHours || 4,
    standardAllowance: 20,
    graduatingWithinYear: false,
    totalHours: 24,
    amountCents: 150000,
    decision: E.ExtraHoursDecision.APPROVED,
    settlementOption,
    settlementStatus,
    open: false,
    decisionBy: coordinator._id,
    responseNote: `Seeded ${settlementStatus.toLowerCase()} extra-hours case.`,
    activatedAt: new Date(),
  });

  let installment = null;
  if (settlementOption === E.SettlementOption.INSTALLMENT) {
    const instRef = `INST-${reference}`;
    installment = await M.UniversityInstallment.findOne({ reference: instRef });
    installment ??= await M.UniversityInstallment.create({
      student: youssef._id,
      reference: instRef,
      dueDate: new Date(Date.now() + 30 * 86400000),
      status: E.InstallmentStatus.OPEN,
    });
  }

  let walletTx = null;
  if (settlementOption === E.SettlementOption.WALLET && wallet) {
    walletTx = await M.WalletTransaction.create({
      wallet: wallet._id,
      student: youssef._id,
      type:
        settlementStatus === E.SettlementStatus.REFUNDED
          ? E.WalletTxType.REFUND_CREDIT
          : E.WalletTxType.PAYMENT_DEBIT,
      amount: mongoose.Types.Decimal128.fromString("1500.00"),
      balanceAfter: mongoose.Types.Decimal128.fromString("1500.00"),
      related: { model: E.RelatedModel.EXTRA_HOURS_REQUEST, id: reqDoc._id },
    });
  }

  settlement = await M.ExtraHoursSettlement.create({
    request: reqDoc._id,
    student: youssef._id,
    method: settlementOption,
    status: settlementStatus,
    amountCents: 150000,
    reference,
    ...(installment
      ? {
          installment: installment._id,
          installmentReference: installment.reference,
          dueDate: installment.dueDate,
        }
      : {}),
    ...(walletTx ? { walletTransaction: walletTx._id } : {}),
    settledAt:
      settlementStatus === E.SettlementStatus.PAID ? new Date() : undefined,
    reversedAt:
      settlementStatus === E.SettlementStatus.REFUNDED ? new Date() : undefined,
  });

  return { request: reqDoc, settlement };
};

const seedAdvisingStudentNotifications = async ({
  youssef,
  advisor,
  coordinator,
  term,
  youssefSchedule,
}) => {
  if (
    !youssef ||
    !advisor ||
    !coordinator ||
    !term ||
    !youssefSchedule ||
    !youssefSchedule.entries?.length
  ) {
    console.warn(
      "[seedStudentNotifications] Skipping Youssef Ali:",
      !youssef
        ? "user youssef.ali@student.guc.edu.eg not found"
        : !advisor
          ? "no active ADVISOR found"
          : !coordinator
            ? "no active COORDINATOR found"
            : !term
              ? "no AcademicTerm found"
              : "no Schedule with entries found for Youssef",
    );
    return { created: 0, existing: 0 };
  }

  const slotEntry =
    youssefSchedule.entries.find((e) => e.tutorialSlot || e.lectureSlot) ||
    youssefSchedule.entries[0];
  const slotType = slotEntry.tutorialSlot
    ? E.SlotType.TUTORIAL
    : E.SlotType.LECTURE;
  const currentSlot = slotEntry.tutorialSlot || slotEntry.lectureSlot;
  const course = await M.Course.findById(slotEntry.course).lean();

  // 1. Slot-change decision
  let slotChange = await M.SlotChangeRequest.findOne({
    student: youssef._id,
    term: term._id,
    status: { $in: [E.SlotChangeStatus.APPROVED, E.SlotChangeStatus.REJECTED] },
  });
  if (!slotChange && currentSlot) {
    slotChange = await M.SlotChangeRequest.create({
      student: youssef._id,
      term: term._id,
      schedule: youssefSchedule._id,
      course: slotEntry.course,
      offering: slotEntry.offering,
      slotType,
      currentSlot,
      note: "Prefer a morning slot.",
      status: E.SlotChangeStatus.APPROVED,
      statusUpdatedAt: new Date(),
      responseNote: "Approved and updated on your advising schedule.",
      decidedBy: advisor._id,
      decidedAt: new Date(),
    });
  }

  // 2. Wallet + Extra hours (Paid, Deferred, Refunded)
  let wallet = await M.Wallet.findOne({ student: youssef._id });
  wallet ??= await M.Wallet.create({
    student: youssef._id,
    balance: mongoose.Types.Decimal128.fromString("1500.00"),
    currency: "EGP",
  });

  const paidCase = await ensureExtraHoursCase({
    youssef,
    advisor,
    coordinator,
    term,
    youssefSchedule,
    course,
    reference: "SEED-EH-PAID-YOUSSEF",
    settlementOption: E.SettlementOption.WALLET,
    settlementStatus: E.SettlementStatus.PAID,
    wallet,
  });

  const deferredCase = await ensureExtraHoursCase({
    youssef,
    advisor,
    coordinator,
    term,
    youssefSchedule,
    course,
    reference: "SEED-EH-DEFERRED-YOUSSEF",
    settlementOption: E.SettlementOption.INSTALLMENT,
    settlementStatus: E.SettlementStatus.DEFERRED,
    wallet,
  });

  const refundCase = await ensureExtraHoursCase({
    youssef,
    advisor,
    coordinator,
    term,
    youssefSchedule,
    course,
    reference: "SEED-EH-REFUND-YOUSSEF",
    settlementOption: E.SettlementOption.WALLET,
    settlementStatus: E.SettlementStatus.REFUNDED,
    wallet,
  });

  // 3. Graduation plan decision
  let gradPlan = await M.GraduationPlan.findOne({
    student: youssef._id,
    "decision.outcome": { $in: ["ACCEPTED", "REJECTED"] },
  });
  if (!gradPlan) {
    gradPlan = await M.GraduationPlan.create({
      student: youssef._id,
      createdBy: advisor._id,
      assignments: [
        {
          course: course._id,
          season: term.season,
          academicYear: term.academicYear,
        },
      ],
      status: E.GraduationPlanStatus.ACCEPTED,
      submittedAt: new Date(Date.now() - 2 * 86400000),
      submittedBy: advisor._id,
      decision: {
        outcome: "ACCEPTED",
        note: "Your graduation plan has been approved.",
        decidedBy: coordinator._id,
        decidedAt: new Date(Date.now() - 86400000),
      },
    });
  }

  // 4. Exit-exam decision (leave existing PENDING/APPROVED untouched if present)
  let exitExam = await M.ExitExamRequest.findOne({
    student: youssef._id,
    status: { $in: [E.RequestStatus.APPROVED, E.RequestStatus.REJECTED] },
  });
  if (!exitExam) {
    const existingActive = await M.ExitExamRequest.findOne({
      student: youssef._id,
      status: E.RequestStatus.PENDING,
    });
    if (existingActive) {
      exitExam = existingActive;
    } else {
      exitExam = await M.ExitExamRequest.create({
        student: youssef._id,
        term: term._id,
        course: course._id,
        reason: E.ExitExamReason.NOT_OFFERED,
        explanation: "Course is not offered before graduation.",
        status: E.RequestStatus.APPROVED,
        statusUpdatedAt: new Date(),
        requestedBy: advisor._id,
        responseNote: "Approved for exit exam.",
        decidedBy: coordinator._id,
        decidedAt: new Date(),
      });
    }
  }

  const items = [
    {
      type: E.NotificationType.ADVISING_SCHEDULE_READY_FOR_REVIEW,
      title: "Advising schedule ready for review",
      message:
        "Your advisor prepared your advising schedule. Please review and approve or request slot changes.",
      related: { model: E.RelatedModel.SCHEDULE, id: youssefSchedule._id },
      dedupeKey: "seed:youssef:ADVISING_SCHEDULE_READY_FOR_REVIEW",
    },
    ...(slotChange
      ? [
          {
            type: E.NotificationType.SLOT_CHANGE_DECIDED,
            title: "Slot-change request approved",
            message: `Your slot-change request for ${course?.code || "your course"} has been approved.`,
            related: {
              model: E.RelatedModel.SLOT_CHANGE_REQUEST,
              id: slotChange._id,
            },
            dedupeKey: "seed:youssef:SLOT_CHANGE_DECIDED",
          },
        ]
      : []),
    {
      type: E.NotificationType.SCHEDULE_PROCESSED,
      title: "Schedule processed",
      message: "Your advising schedule has been processed and finalized.",
      related: { model: E.RelatedModel.SCHEDULE, id: youssefSchedule._id },
      dedupeKey: "seed:youssef:SCHEDULE_PROCESSED",
    },
    {
      type: E.NotificationType.SCHEDULE_REOPENED,
      title: "Schedule reopened",
      message:
        "Your advising schedule has been reopened by your advisor for updates.",
      related: { model: E.RelatedModel.SCHEDULE, id: youssefSchedule._id },
      dedupeKey: "seed:youssef:SCHEDULE_REOPENED",
    },
    {
      type: E.NotificationType.EXTRA_HOURS_DECIDED,
      title: "Extra hours request approved",
      message: `Your extra-hours request for ${course?.code || "additional credit hours"} has been approved.`,
      related: {
        model: E.RelatedModel.EXTRA_HOURS_REQUEST,
        id: paidCase.request._id,
      },
      dedupeKey: "seed:youssef:EXTRA_HOURS_DECIDED",
    },
    {
      type: E.NotificationType.PAYMENT_COMPLETED,
      title: "Payment completed",
      message:
        "Your extra-hours payment of 1,500.00 EGP via wallet has been completed.",
      related: {
        model: E.RelatedModel.PAYMENT,
        id: paidCase.settlement._id,
      },
      dedupeKey: "seed:youssef:PAYMENT_COMPLETED",
    },
    {
      type: E.NotificationType.CHARGE_DEFERRED,
      title: "Charge deferred to next installment",
      message:
        "Your extra-hours charge of 1,500.00 EGP has been deferred to your next university installment.",
      related: {
        model: E.RelatedModel.EXTRA_HOURS_REQUEST,
        id: deferredCase.request._id,
      },
      dedupeKey: "seed:youssef:CHARGE_DEFERRED",
    },
    {
      type: E.NotificationType.REFUND_ISSUED,
      title: "Refund issued",
      message:
        "A refund of 1,500.00 EGP for your cancelled extra-hours request has been credited to your wallet.",
      related: {
        model: E.RelatedModel.EXTRA_HOURS_REQUEST,
        id: refundCase.request._id,
      },
      dedupeKey: "seed:youssef:REFUND_ISSUED",
    },
    {
      type: E.NotificationType.GRADUATION_PLAN_DECIDED,
      title: "Graduation plan accepted",
      message: "Your graduation plan has been accepted.",
      related: {
        model: E.RelatedModel.GRADUATION_PLAN,
        id: gradPlan._id,
      },
      dedupeKey: "seed:youssef:GRADUATION_PLAN_DECIDED",
    },
    {
      type: E.NotificationType.EXIT_EXAM_DECIDED,
      title: "Exit-exam request approved",
      message: `Your exit-exam request for ${course?.code || "your course"} has been approved.`,
      related: {
        model: E.RelatedModel.EXIT_EXAM_REQUEST,
        id: exitExam._id,
      },
      dedupeKey: "seed:youssef:EXIT_EXAM_DECIDED",
    },
  ];

  let created = 0;
  let existing = 0;
  for (const item of items) {
    const res = await upsertSeedNotification({
      studentId: youssef._id,
      ...item,
    });
    if (res.created) created += 1;
    else existing += 1;
  }

  return { created, existing };
};

const seedAdvisorNotifications = async ({
  advisor,
  youssef,
  term,
  youssefSchedule,
}) => {
  if (!advisor || !youssef || !term || !youssefSchedule?.entries?.length) {
    console.warn(
      "[seedStudentNotifications] Skipping Nada Fawzy:",
      !advisor
        ? "advisor not found"
        : !youssef
          ? "assigned student Youssef Ali not found"
          : !term
            ? "no AcademicTerm found"
            : "no Schedule with entries found for Youssef",
    );
    return { created: 0, existing: 0 };
  }

  const slotEntry =
    youssefSchedule.entries.find((e) => e.tutorialSlot || e.lectureSlot) ||
    youssefSchedule.entries[0];
  const slotType = slotEntry.tutorialSlot
    ? E.SlotType.TUTORIAL
    : E.SlotType.LECTURE;
  const currentSlot = slotEntry.tutorialSlot || slotEntry.lectureSlot;
  const course = await M.Course.findById(slotEntry.course).lean();

  let pendingSlotChange = await M.SlotChangeRequest.findOne({
    student: youssef._id,
    term: term._id,
    status: E.SlotChangeStatus.PENDING,
  });
  if (!pendingSlotChange && currentSlot) {
    pendingSlotChange = await M.SlotChangeRequest.create({
      student: youssef._id,
      term: term._id,
      schedule: youssefSchedule._id,
      course: slotEntry.course,
      offering: slotEntry.offering,
      slotType,
      currentSlot,
      note: "Need a different tutorial group to avoid a conflict.",
      status: E.SlotChangeStatus.PENDING,
      statusUpdatedAt: new Date(),
    });
  }

  let withdrawnSlotChange = await M.SlotChangeRequest.findOne({
    student: youssef._id,
    term: term._id,
    status: E.SlotChangeStatus.WITHDRAWN,
  });
  if (!withdrawnSlotChange && currentSlot) {
    withdrawnSlotChange = await M.SlotChangeRequest.create({
      student: youssef._id,
      term: term._id,
      schedule: youssefSchedule._id,
      course: slotEntry.course,
      offering: slotEntry.offering,
      slotType,
      currentSlot,
      note: "Withdrawn because the earlier slot worked out.",
      status: E.SlotChangeStatus.WITHDRAWN,
      statusUpdatedAt: new Date(),
    });
  }

  const studentLabel = youssef.studentProfile?.studentId
    ? `${youssef.fullName} (${youssef.studentProfile.studentId})`
    : youssef.fullName;
  const courseSuffix = course?.code ? ` for ${course.code}` : "";

  const items = [
    {
      type: E.NotificationType.ADVISOR_STUDENT_ASSIGNED,
      title: "New advising student assigned",
      message: `${studentLabel} has been assigned to you as an advising student.`,
      related: { model: E.RelatedModel.USER, id: youssef._id },
      dedupeKey: "seed:nada:ADVISOR_STUDENT_ASSIGNED",
    },
    ...(pendingSlotChange
      ? [
          {
            type: E.NotificationType.SLOT_CHANGE_SUBMITTED,
            title: "Slot-change request submitted",
            message: `${studentLabel} submitted a slot-change request${courseSuffix}.`,
            related: {
              model: E.RelatedModel.SLOT_CHANGE_REQUEST,
              id: pendingSlotChange._id,
            },
            dedupeKey: "seed:nada:SLOT_CHANGE_SUBMITTED",
          },
        ]
      : []),
    ...(withdrawnSlotChange
      ? [
          {
            type: E.NotificationType.SLOT_CHANGE_WITHDRAWN,
            title: "Slot-change request withdrawn",
            message: `${studentLabel} withdrew their slot-change request${courseSuffix}.`,
            related: {
              model: E.RelatedModel.SLOT_CHANGE_REQUEST,
              id: withdrawnSlotChange._id,
            },
            dedupeKey: "seed:nada:SLOT_CHANGE_WITHDRAWN",
          },
        ]
      : []),
  ];

  let created = 0;
  let existing = 0;
  for (const item of items) {
    const res = await upsertAdvisorSeedNotification({
      advisorId: advisor._id,
      ...item,
    });
    if (res.created) created += 1;
    else existing += 1;
  }

  return { created, existing };
};

const seedCoordinatorNotifications = async ({
  coordinator,
  advisor,
  youssef,
  laila,
  term,
  youssefSchedule,
}) => {
  const targetStudent = laila || youssef;
  if (
    !coordinator ||
    !advisor ||
    !targetStudent ||
    !term ||
    !youssefSchedule?.entries?.length
  ) {
    console.warn(
      "[seedStudentNotifications] Skipping Mona Hassan:",
      !coordinator
        ? "coordinator not found"
        : !advisor
          ? "advisor not found"
          : !targetStudent
            ? "target advising student not found"
            : !term
              ? "no AcademicTerm found"
              : "no Schedule with entries found",
    );
    return { created: 0, existing: 0 };
  }

  const firstEntry = youssefSchedule.entries[0];
  const course = await M.Course.findById(firstEntry.course).lean();

  // 1. Submitted graduation plan awaiting coordinator review
  let submittedPlan = await M.GraduationPlan.findOne({
    status: E.GraduationPlanStatus.SUBMITTED,
  });
  if (!submittedPlan && course) {
    submittedPlan = await M.GraduationPlan.create({
      student: targetStudent._id,
      createdBy: advisor._id,
      assignments: [
        {
          course: course._id,
          season: term.season,
          academicYear: term.academicYear,
        },
      ],
      status: E.GraduationPlanStatus.SUBMITTED,
      submittedAt: new Date(),
      submittedBy: advisor._id,
    });
  }

  // 2. Pending exit-exam request (respects partial unique index on student when PENDING/APPROVED)
  let pendingExitExam = await M.ExitExamRequest.findOne({
    status: E.RequestStatus.PENDING,
  });
  if (!pendingExitExam && course) {
    const existingForTarget = await M.ExitExamRequest.findOne({
      student: targetStudent._id,
      status: { $in: [E.RequestStatus.PENDING, E.RequestStatus.APPROVED] },
    });
    if (existingForTarget) {
      pendingExitExam = existingForTarget;
    } else {
      pendingExitExam = await M.ExitExamRequest.create({
        student: targetStudent._id,
        term: term._id,
        course: course._id,
        reason: E.ExitExamReason.NOT_OFFERED,
        explanation: "Course is not offered before the student's expected graduation.",
        status: E.RequestStatus.PENDING,
        statusUpdatedAt: new Date(),
        requestedBy: advisor._id,
      });
    }
  }

  // 3. Pending mandatory-course removal request
  let pendingRemoval = await M.MandatoryRemovalRequest.findOne({
    status: E.RequestStatus.PENDING,
  });
  if (!pendingRemoval && course) {
    pendingRemoval = await M.MandatoryRemovalRequest.create({
      student: targetStudent._id,
      term: term._id,
      course: course._id,
      reason: E.MandatoryRemovalReason.MAKEUP_ELIGIBILITY,
      note: "Student is eligible for makeup sitting; remove from current term mandatory courses.",
      status: E.RequestStatus.PENDING,
      statusUpdatedAt: new Date(),
      requestedBy: advisor._id,
    });
  }

  // 4. Pending extra-hours request
  let pendingExtraHours = await M.ExtraHoursRequest.findOne({
    decision: E.ExtraHoursDecision.PENDING,
  });
  if (!pendingExtraHours && course) {
    pendingExtraHours = await M.ExtraHoursRequest.create({
      student: youssef._id,
      term: term._id,
      schedule: youssefSchedule._id,
      requestedBy: advisor._id,
      entries: [
        {
          offering: firstEntry.offering,
          course: firstEntry.course,
          lectureSlot: firstEntry.lectureSlot,
          tutorialSlot: firstEntry.tutorialSlot,
          labSlot: firstEntry.labSlot,
        },
      ],
      items: [
        {
          course: course._id,
          code: course.code,
          name: course.name,
          hours: course.creditHours || 4,
          repeated: false,
          rateCents: 37500,
          amountCents: 150000,
        },
      ],
      requestedHours: course.creditHours || 4,
      standardAllowance: 20,
      graduatingWithinYear: false,
      totalHours: 24,
      amountCents: 150000,
      decision: E.ExtraHoursDecision.PENDING,
      settlementOption: E.SettlementOption.NONE,
      settlementStatus: E.SettlementStatus.NOT_APPLICABLE,
      open: true,
    });
  }

  // 5. Financial reversal reference (from existing refunded or paid extra-hours request)
  const reversalTarget =
    (await M.ExtraHoursRequest.findOne({
      student: youssef._id,
      settlementStatus: {
        $in: [E.SettlementStatus.PAID, E.SettlementStatus.REFUNDED],
      },
    })) || pendingExtraHours;

  const targetLabel = targetStudent.studentProfile?.studentId
    ? `${targetStudent.fullName} (${targetStudent.studentProfile.studentId})`
    : targetStudent.fullName;
  const youssefLabel = youssef.studentProfile?.studentId
    ? `${youssef.fullName} (${youssef.studentProfile.studentId})`
    : youssef.fullName;
  const courseSuffix = course?.code ? ` for ${course.code}` : "";

  const items = [
    ...(submittedPlan
      ? [
          {
            type: E.NotificationType.GRADUATION_PLAN_SUBMITTED,
            title: "Graduation plan submitted",
            message: `A graduation plan for ${targetLabel} has been submitted and requires review.`,
            related: {
              model: E.RelatedModel.GRADUATION_PLAN,
              id: submittedPlan._id,
            },
            dedupeKey: "seed:mona:GRADUATION_PLAN_SUBMITTED",
          },
        ]
      : []),
    ...(pendingExitExam
      ? [
          {
            type: E.NotificationType.EXIT_EXAM_ACTION_REQUIRED,
            title: "Exit-exam request requires action",
            message: `An exit-exam request${courseSuffix} for ${targetLabel} requires coordinator action.`,
            related: {
              model: E.RelatedModel.EXIT_EXAM_REQUEST,
              id: pendingExitExam._id,
            },
            dedupeKey: "seed:mona:EXIT_EXAM_ACTION_REQUIRED",
          },
        ]
      : []),
    ...(pendingRemoval
      ? [
          {
            type: E.NotificationType.MANDATORY_REMOVAL_ACTION_REQUIRED,
            title: "Mandatory-course removal requires action",
            message: `A mandatory-course removal request${courseSuffix} for ${targetLabel} requires coordinator action.`,
            related: {
              model: E.RelatedModel.MANDATORY_REMOVAL_REQUEST,
              id: pendingRemoval._id,
            },
            dedupeKey: "seed:mona:MANDATORY_REMOVAL_ACTION_REQUIRED",
          },
        ]
      : []),
    ...(pendingExtraHours
      ? [
          {
            type: E.NotificationType.EXTRA_HOURS_ACTION_REQUIRED,
            title: "Extra-hours request requires action",
            message: `An extra-hours request${courseSuffix} for ${youssefLabel} requires coordinator action.`,
            related: {
              model: E.RelatedModel.EXTRA_HOURS_REQUEST,
              id: pendingExtraHours._id,
            },
            dedupeKey: "seed:mona:EXTRA_HOURS_ACTION_REQUIRED",
          },
        ]
      : []),
    ...(reversalTarget
      ? [
          {
            type: E.NotificationType.FINANCIAL_REVERSAL_ACTION_REQUIRED,
            title: "Financial-reversal request requires action",
            message: `A financial-reversal request for ${youssefLabel} requires coordinator action.`,
            related: {
              model: E.RelatedModel.FINANCIAL_REVERSAL_REQUEST,
              id: reversalTarget._id,
            },
            dedupeKey: "seed:mona:FINANCIAL_REVERSAL_ACTION_REQUIRED",
          },
        ]
      : []),
    {
      type: E.NotificationType.ADVISING_DEADLINE_REMINDER,
      title: "Advising deadline reminder: open schedules",
      message: `Advising schedules remain open for ${term.season} ${term.academicYear} ahead of the ${new Date(term.advisingDeadline).toISOString().slice(0, 10)} advising deadline.`,
      related: {
        model: E.RelatedModel.TERM,
        id: term._id,
      },
      dedupeKey: "seed:mona:ADVISING_DEADLINE_REMINDER",
    },
  ];

  let created = 0;
  let existing = 0;
  for (const item of items) {
    const res = await upsertCoordinatorSeedNotification({
      coordinatorId: coordinator._id,
      ...item,
    });
    if (res.created) created += 1;
    else existing += 1;
  }

  return { created, existing };
};

const seedStudentNotifications = async () => {
  const [sara, youssef, laila, namedAdvisor, namedCoordinator, fallbackTerm] =
    await Promise.all([
      M.User.findOne({ email: "sara.ahmed@student.guc.edu.eg" }),
      M.User.findOne({ email: "youssef.ali@student.guc.edu.eg" }),
      M.User.findOne({ email: "laila.mahmoud@student.guc.edu.eg" }),
      M.User.findOne({ email: "nada.fawzy@guc.edu.eg" }),
      M.User.findOne({ email: "mona.hassan@guc.edu.eg" }),
      M.AcademicTerm.findOne().sort({ termStart: -1 }),
    ]);

  const [advisor, coordinator, saraSchedule, youssefSchedule] =
    await Promise.all([
      namedAdvisor || M.User.findOne({ role: E.Role.ADVISOR, isActive: true }),
      namedCoordinator ||
        M.User.findOne({ role: E.Role.COORDINATOR, isActive: true }),
      sara
        ? M.Schedule.findOne({ student: sara._id }).sort({ createdAt: -1 })
        : null,
      youssef
        ? M.Schedule.findOne({ student: youssef._id }).sort({ createdAt: -1 })
        : null,
    ]);

  const [saraTerm, youssefTerm] = await Promise.all([
    saraSchedule?.term
      ? M.AcademicTerm.findById(saraSchedule.term)
      : fallbackTerm,
    youssefSchedule?.term
      ? M.AcademicTerm.findById(youssefSchedule.term)
      : fallbackTerm,
  ]);

  const saraStats = await seedNormalStudentNotifications({
    sara,
    term: saraTerm,
    saraSchedule,
  });
  const youssefStats = await seedAdvisingStudentNotifications({
    youssef,
    advisor,
    coordinator,
    term: youssefTerm,
    youssefSchedule,
  });
  const nadaStats = await seedAdvisorNotifications({
    advisor,
    youssef,
    term: youssefTerm,
    youssefSchedule,
  });
  const monaStats = await seedCoordinatorNotifications({
    coordinator,
    advisor,
    youssef,
    laila,
    term: youssefTerm,
    youssefSchedule,
  });

  return {
    sara: saraStats,
    youssef: youssefStats,
    nada: nadaStats,
    mona: monaStats,
  };
};

if (require.main === module) {
  (async () => {
    try {
      if (env.nodeEnv === "production") {
        throw new Error("Notification seed is disabled in production.");
      }
      await connectDB();
      if (!mongoose.connection.name.toLowerCase().includes(REQUIRED_DB_NAME_PART)) {
        throw new Error(
          `Refusing to seed "${mongoose.connection.name}": database name must contain "${REQUIRED_DB_NAME_PART}".`,
        );
      }
      const stats = await seedStudentNotifications();
      console.log("Seeded student notifications:", JSON.stringify(stats, null, 2));
    } catch (err) {
      console.error(err.message);
      process.exitCode = 1;
    } finally {
      await mongoose.disconnect();
    }
  })();
}

module.exports = seedStudentNotifications;
