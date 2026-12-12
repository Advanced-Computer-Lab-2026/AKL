/**
 * @file seedFinancials.js
 * @description Idempotently seeds extra-hours financial records and eligible
 * cancelled requests (paid -> refundable to wallet, deferred -> cancellable
 * installment) for Coordinator (`mona.hassan@guc.edu.eg`) and Administrator
 * (`karim.adel@guc.edu.eg`) testing. Includes multiple refundable paid cases.
 *
 * Usage (from backend/): npm run seed:financials
 */

const mongoose = require("mongoose");
const env = require("../config/env");
const connectDB = require("../config/db");
const M = require("../models");
const E = require("../models/enums");

const REQUIRED_DB_NAME_PART = "test";

const ensureWallet = async (studentId) => {
  let wallet = await M.Wallet.findOne({ student: studentId });
  if (!wallet) {
    wallet = await M.Wallet.create({
      student: studentId,
      balance: mongoose.Types.Decimal128.fromString("3000.00"),
      currency: "EGP",
    });
  }
  return wallet;
};

const ensureInstallment = async (studentId, reference) => {
  let inst = await M.UniversityInstallment.findOne({ reference });
  if (!inst) {
    inst = await M.UniversityInstallment.create({
      student: studentId,
      reference,
      dueDate: new Date(Date.now() + 45 * 86400000),
      status: E.InstallmentStatus.OPEN,
    });
  }
  return inst;
};

const ensureFinancialCase = async ({
  reference,
  student,
  advisor,
  coordinator,
  term,
  schedule,
  course,
  entry,
  decision,
  settlementOption,
  settlementStatus,
  amountCents,
  note,
  wallet,
  installment,
  gatewayAttemptStatus,
}) => {
  const existingSettlement = await M.ExtraHoursSettlement.findOne({ reference });
  if (existingSettlement) {
    return { created: false, reference };
  }

  const now = new Date();
  const history = [
    {
      actor: advisor._id,
      action: "REQUESTED",
      note: "Requested extra credit hours.",
      at: new Date(now.getTime() - 4 * 86400000),
    },
    {
      actor: coordinator._id,
      action: E.ExtraHoursDecision.APPROVED,
      note: "Approved extra hours.",
      at: new Date(now.getTime() - 3 * 86400000),
    },
    {
      actor: student._id,
      action:
        settlementOption === E.SettlementOption.INSTALLMENT
          ? E.SettlementStatus.DEFERRED
          : E.SettlementStatus.PAID,
      note: `Settled via ${settlementOption}.`,
      at: new Date(now.getTime() - 2 * 86400000),
    },
  ];

  if (decision === E.ExtraHoursDecision.CANCELLED) {
    history.push({
      actor: coordinator._id,
      action: E.ExtraHoursDecision.CANCELLED,
      note,
      at: new Date(now.getTime() - 86400000),
    });
  }

  if (settlementStatus === E.SettlementStatus.REFUNDED) {
    history.push({
      actor: coordinator._id,
      action: E.SettlementStatus.REFUNDED,
      note: "Refunded paid extra-hours charge to student wallet.",
      at: now,
    });
  }

  const request = await M.ExtraHoursRequest.create({
    student: student._id,
    term: term._id,
    schedule: schedule._id,
    requestedBy: advisor._id,
    entries: [
      {
        offering: entry.offering,
        course: entry.course,
        lectureSlot: entry.lectureSlot,
        tutorialSlot: entry.tutorialSlot,
        labSlot: entry.labSlot,
      },
    ],
    items: [
      {
        course: course._id,
        code: course.code,
        name: course.name,
        hours: course.creditHours || 4,
        repeated: false,
        rateCents: Math.round(amountCents / (course.creditHours || 4)),
        amountCents,
      },
    ],
    requestedHours: course.creditHours || 4,
    standardAllowance: 20,
    graduatingWithinYear: false,
    totalHours: 24,
    amountCents,
    decision,
    settlementOption,
    settlementStatus,
    open: false,
    decisionBy: coordinator._id,
    responseNote: note,
    activatedAt: new Date(now.getTime() - 2 * 86400000),
    history,
  });

  let walletTx = null;
  if (settlementOption === E.SettlementOption.WALLET && wallet) {
    const amountStr = (amountCents / 100).toFixed(2);
    walletTx = await M.WalletTransaction.create({
      wallet: wallet._id,
      student: student._id,
      type:
        settlementStatus === E.SettlementStatus.REFUNDED
          ? E.WalletTxType.REFUND_CREDIT
          : E.WalletTxType.PAYMENT_DEBIT,
      amount: mongoose.Types.Decimal128.fromString(amountStr),
      balanceAfter: wallet.balance,
      related: { model: E.RelatedModel.EXTRA_HOURS_REQUEST, id: request._id },
    });
  }

  const settlement = await M.ExtraHoursSettlement.create({
    request: request._id,
    student: student._id,
    method: settlementOption,
    status: settlementStatus,
    amountCents,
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
      settlementOption !== E.SettlementOption.INSTALLMENT
        ? new Date(now.getTime() - 2 * 86400000)
        : undefined,
    ...(settlementStatus === E.SettlementStatus.REFUNDED
      ? { reversedAt: now }
      : {}),
  });

  if (gatewayAttemptStatus) {
    const gwRef = `GW-${reference}`;
    const existingAttempt = await M.GatewayAttempt.findOne({ reference: gwRef });
    if (!existingAttempt) {
      await M.GatewayAttempt.create({
        request: request._id,
        student: student._id,
        reference: gwRef,
        amountCents,
        status: gatewayAttemptStatus,
        checkoutUrl: `https://checkout.sandbox.local/${reference}`,
      });
    }
  }

  return { created: true, reference };
};

const seedFinancials = async () => {
  const [youssef, laila, advisor, coordinator, admin, fallbackTerm] =
    await Promise.all([
      M.User.findOne({ email: "youssef.ali@student.guc.edu.eg" }),
      M.User.findOne({ email: "laila.mahmoud@student.guc.edu.eg" }),
      M.User.findOne({ email: "nada.fawzy@guc.edu.eg" }),
      M.User.findOne({ email: "mona.hassan@guc.edu.eg" }),
      M.User.findOne({ email: "karim.adel@guc.edu.eg" }),
      M.AcademicTerm.findOne().sort({ termStart: -1 }),
    ]);

  const resolvedAdvisor =
    advisor || (await M.User.findOne({ role: E.Role.ADVISOR, isActive: true }));
  const resolvedCoordinator =
    coordinator ||
    (await M.User.findOne({ role: E.Role.COORDINATOR, isActive: true }));

  if (!youssef || !resolvedAdvisor || !resolvedCoordinator) {
    throw new Error(
      "Missing base users (youssef.ali@student.guc.edu.eg, advisor, coordinator). Run `npm run seed` first.",
    );
  }

  const youssefSchedule = await M.Schedule.findOne({
    student: youssef._id,
  }).sort({ createdAt: -1 });
  if (!youssefSchedule?.entries?.length) {
    throw new Error(
      "Youssef Ali has no schedule with entries. Run `npm run seed` first.",
    );
  }

  const term =
    (await M.AcademicTerm.findById(youssefSchedule.term)) || fallbackTerm;
  const entry = youssefSchedule.entries[0];
  const course = await M.Course.findById(entry.course).lean();

  const secondStudent = laila || youssef;
  const secondSchedule =
    (laila &&
      (await M.Schedule.findOne({ student: laila._id }).sort({
        createdAt: -1,
      }))) ||
    youssefSchedule;
  const secondEntry = secondSchedule.entries[0] || entry;
  const secondCourse =
    (await M.Course.findById(secondEntry.course).lean()) || course;

  const [youssefWallet, secondWallet, instYoussef, instSecond] =
    await Promise.all([
      ensureWallet(youssef._id),
      ensureWallet(secondStudent._id),
      ensureInstallment(youssef._id, "INST-FIN-SEED-YOUSSEF"),
      ensureInstallment(secondStudent._id, "INST-FIN-SEED-LAILA"),
    ]);

  const specs = [
    // Eligible cancelled PAID (Wallet) -> Coordinator (Mona) or Admin (Karim) can refund to wallet
    {
      reference: "FIN-CANCELLED-PAID-WALLET-1",
      student: youssef,
      advisor: resolvedAdvisor,
      coordinator: resolvedCoordinator,
      term,
      schedule: youssefSchedule,
      course,
      entry,
      decision: E.ExtraHoursDecision.CANCELLED,
      settlementOption: E.SettlementOption.WALLET,
      settlementStatus: E.SettlementStatus.PAID,
      amountCents: 180000,
      note: "Cancelled approved extra hours; eligible for wallet refund.",
      wallet: youssefWallet,
    },
    // Eligible cancelled PAID (Gateway) -> Coordinator or Admin can refund to wallet
    {
      reference: "FIN-CANCELLED-PAID-GATEWAY-2",
      student: secondStudent,
      advisor: resolvedAdvisor,
      coordinator: admin || resolvedCoordinator,
      term,
      schedule: secondSchedule,
      course: secondCourse,
      entry: secondEntry,
      decision: E.ExtraHoursDecision.CANCELLED,
      settlementOption: E.SettlementOption.GATEWAY,
      settlementStatus: E.SettlementStatus.PAID,
      amountCents: 220000,
      note: "Cancelled gateway-paid extra hours; eligible for wallet refund.",
      wallet: secondWallet,
      gatewayAttemptStatus: E.GatewayStatus.PAID,
    },
    ...Array.from({ length: 30 }, (_, index) => {
      const variant = index % 4;
      const useYoussef = variant === 0 || variant === 3;
      const student = useYoussef ? youssef : secondStudent;
      const useWallet = variant < 2;

      return {
        reference: `FIN-REFUND-TEST-${String(index + 1).padStart(2, "0")}`,
        student,
        advisor: resolvedAdvisor,
        coordinator:
          index % 2 === 0 ? resolvedCoordinator : admin || resolvedCoordinator,
        term,
        schedule: useYoussef ? youssefSchedule : secondSchedule,
        course: useYoussef ? course : secondCourse,
        entry: useYoussef ? entry : secondEntry,
        decision: E.ExtraHoursDecision.CANCELLED,
        settlementOption: useWallet
          ? E.SettlementOption.WALLET
          : E.SettlementOption.GATEWAY,
        settlementStatus: E.SettlementStatus.PAID,
        amountCents: 50000 + index * 25000,
        note: "Cancelled paid request seeded for refund testing.",
        wallet: useYoussef ? youssefWallet : secondWallet,
        ...(!useWallet
          ? { gatewayAttemptStatus: E.GatewayStatus.PAID }
          : {}),
      };
    }),
    // Eligible cancelled DEFERRED (Installment) -> Coordinator or Admin can cancel unpaid deferred charge
    {
      reference: "FIN-CANCELLED-DEFERRED-3",
      student: youssef,
      advisor: resolvedAdvisor,
      coordinator: resolvedCoordinator,
      term,
      schedule: youssefSchedule,
      course,
      entry,
      decision: E.ExtraHoursDecision.CANCELLED,
      settlementOption: E.SettlementOption.INSTALLMENT,
      settlementStatus: E.SettlementStatus.DEFERRED,
      amountCents: 150000,
      note: "Cancelled deferred extra hours; eligible to remove unpaid installment charge.",
      installment: instYoussef,
    },
    // Second eligible cancelled DEFERRED (Installment)
    {
      reference: "FIN-CANCELLED-DEFERRED-4",
      student: secondStudent,
      advisor: resolvedAdvisor,
      coordinator: admin || resolvedCoordinator,
      term,
      schedule: secondSchedule,
      course: secondCourse,
      entry: secondEntry,
      decision: E.ExtraHoursDecision.CANCELLED,
      settlementOption: E.SettlementOption.INSTALLMENT,
      settlementStatus: E.SettlementStatus.DEFERRED,
      amountCents: 165000,
      note: "Cancelled deferred extra hours; eligible for deferred charge cancellation.",
      installment: instSecond,
    },
    // Already REFUNDED record for financial history & double-refund protection testing
    {
      reference: "FIN-ALREADY-REFUNDED-5",
      student: youssef,
      advisor: resolvedAdvisor,
      coordinator: resolvedCoordinator,
      term,
      schedule: youssefSchedule,
      course,
      entry,
      decision: E.ExtraHoursDecision.CANCELLED,
      settlementOption: E.SettlementOption.WALLET,
      settlementStatus: E.SettlementStatus.REFUNDED,
      amountCents: 120000,
      note: "Previously refunded extra-hours charge (cannot be refunded twice).",
      wallet: youssefWallet,
    },
    // Active PAID record (Approved) for financial records overview
    {
      reference: "FIN-ACTIVE-PAID-6",
      student: secondStudent,
      advisor: resolvedAdvisor,
      coordinator: resolvedCoordinator,
      term,
      schedule: secondSchedule,
      course: secondCourse,
      entry: secondEntry,
      decision: E.ExtraHoursDecision.APPROVED,
      settlementOption: E.SettlementOption.GATEWAY,
      settlementStatus: E.SettlementStatus.PAID,
      amountCents: 200000,
      note: "Approved and paid extra-hours request.",
      gatewayAttemptStatus: E.GatewayStatus.PAID,
    },
  ];

  const results = [];
  for (const spec of specs) {
    results.push(await ensureFinancialCase(spec));
  }

  return {
    coordinatorEmail: resolvedCoordinator.email,
    adminEmail: admin?.email || "karim.adel@guc.edu.eg",
    created: results.filter((r) => r.created).length,
    existing: results.filter((r) => !r.created).length,
    references: results.map((r) => r.reference),
  };
};

if (require.main === module) {
  (async () => {
    try {
      if (env.nodeEnv === "production") {
        throw new Error("Financials seed is disabled in production.");
      }
      await connectDB();
      if (!mongoose.connection.name.toLowerCase().includes(REQUIRED_DB_NAME_PART)) {
        throw new Error(
          `Refusing to seed "${mongoose.connection.name}": database name must contain "${REQUIRED_DB_NAME_PART}".`,
        );
      }
      const summary = await seedFinancials();
      console.log("Seeded financials:", JSON.stringify(summary, null, 2));
    } catch (err) {
      console.error(err.message);
      process.exitCode = 1;
    } finally {
      await mongoose.disconnect();
    }
  })();
}

module.exports = seedFinancials;
