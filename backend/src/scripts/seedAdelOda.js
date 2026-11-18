/**
 * @file seedAdelOda.js
 * @description Seeds comprehensive, idempotent test data for student Adel Oda (adel.oda@student.guc.edu.eg)
 * covering Requirements 117, 118, 119, 120, and 121:
 * - Req 117: Student notifications for swaps, schedule review/decisions/reopen, extra-hours, payments, deferred charges, refunds, graduation plan, and exit-exams.
 * - Req 118: 2 consecutive probation semesters records + logged probation termination warning email.
 * - Req 119: Advisor notifications for assigned advising student, slot-change submission, and withdrawal.
 * - Req 120: Coordinator notifications for graduation plan, exit-exam, removal, extra-hours, and financial reversal action items.
 * - Req 121: Advisor & Coordinator advising deadline reminders for open advising schedules.
 */

const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const models = require("../models");
const {
  AcademicStanding,
  AdvisingReason,
  AdvisingWorkflowStatus,
  CourseType,
  Day,
  EmailTemplate,
  EnrollmentStatus,
  ExamSitting,
  ExtraHoursDecision,
  Grade,
  GraduationPlanStatus,
  Major,
  MandatoryRemovalReason,
  NotificationType,
  RelatedModel,
  RequestStatus,
  Role,
  ScheduleType,
  Season,
  SettlementOption,
  SettlementStatus,
  SlotChangeStatus,
  SlotType,
  StudentType,
  WalletTxType,
} = require("../models/enums");
const { getCurrentTerm } = require("../utils/term");

const BCRYPT_COST = 10;
const SEED_PASSWORD = "Jadwal-Dev-2026!";

const daysAgo = (days) => new Date(Date.now() - days * 86400000);

async function seedAdelOdaData() {
  const {
    AcademicTerm,
    Course,
    CourseEnrollment,
    CourseOffering,
    EmailLog,
    ExtraHoursRequest,
    GraduationPlan,
    MandatoryRemovalRequest,
    Notification,
    Schedule,
    SlotChangeRequest,
    SlotGroup,
    User,
    Wallet,
    WalletTransaction,
  } = models;

  // 1. Resolve Current Term
  let term = await AcademicTerm.findOne({
    season: Season.WINTER,
    academicYear: "2026-2027",
  });
  if (!term) {
    try {
      term = await getCurrentTerm();
    } catch {
      term = await AcademicTerm.findOne().sort({ termStart: -1 });
    }
  }

  if (!term) {
    term = await AcademicTerm.create({
      academicYear: "2026-2027",
      season: Season.WINTER,
      termStart: new Date("2026-09-20"),
      termEnd: new Date("2027-01-25"),
      teachingStart: new Date("2026-09-27"),
      teachingEnd: new Date("2026-12-25"),
      advisingDeadline: new Date(Date.now() + 3 * 86400000),
      swapDeadline: new Date(Date.now() + 7 * 86400000),
    });
  }

  // 2. Ensure Past Terms for Probation History (Req 118)
  let pastTerm1 = await AcademicTerm.findOne({ academicYear: "2025-2026", season: Season.WINTER });
  if (!pastTerm1) {
    pastTerm1 = await AcademicTerm.create({
      academicYear: "2025-2026",
      season: Season.WINTER,
      termStart: new Date("2025-09-20"),
      termEnd: new Date("2026-01-25"),
      teachingStart: new Date("2025-09-27"),
      teachingEnd: new Date("2025-12-25"),
      advisingDeadline: new Date("2025-10-15"),
      swapDeadline: new Date("2025-10-25"),
    });
  }

  let pastTerm2 = await AcademicTerm.findOne({ academicYear: "2025-2026", season: Season.SPRING });
  if (!pastTerm2) {
    pastTerm2 = await AcademicTerm.create({
      academicYear: "2025-2026",
      season: Season.SPRING,
      termStart: new Date("2026-02-10"),
      termEnd: new Date("2026-06-30"),
      teachingStart: new Date("2026-02-15"),
      teachingEnd: new Date("2026-05-25"),
      advisingDeadline: new Date("2026-03-05"),
      swapDeadline: new Date("2026-03-15"),
    });
  }

  // 3. Resolve Coordinator and Advisor
  let coordinator = await User.findOne({ role: Role.COORDINATOR, isActive: true });
  if (!coordinator) {
    const passwordHash = await bcrypt.hash(SEED_PASSWORD, BCRYPT_COST);
    coordinator = await User.create({
      fullName: "Mona Hassan",
      email: "mona.hassan@guc.edu.eg",
      role: Role.COORDINATOR,
      isActive: true,
      passwordHash,
    });
  }

  let advisor = await User.findOne({ role: Role.ADVISOR, isActive: true });
  if (!advisor) {
    const passwordHash = await bcrypt.hash(SEED_PASSWORD, BCRYPT_COST);
    advisor = await User.create({
      fullName: "Nada Fawzy",
      email: "nada.fawzy@guc.edu.eg",
      role: Role.ADVISOR,
      isActive: true,
      passwordHash,
      advisorProfile: {
        department: "Computer Science",
        room: "C6.301",
        title: "Lecturer",
      },
    });
  }

  // 4. Upsert Student Adel Oda (Req 118: 2 consecutive probation semesters)
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, BCRYPT_COST);
  let student = await User.findOne({ email: "adel.oda@student.guc.edu.eg" });

  const studentProfileData = {
    studentId: "58-00001",
    studentType: StudentType.ADVISING,
    major: Major.CS,
    currentSemester: 5,
    studyGroup: "T5",
    gpa: 3.85, // On GUC scale, high GPA > 3.0 indicates probation
    academicStanding: AcademicStanding.PROBATION,
    advisingReason: AdvisingReason.PROBATION,
    completedCreditHours: 54,
    consecutiveProbationSemesters: 2,
    lastProbationEvaluatedTerm: term._id,
    lastProbationWarningTerm: null,
    advisorHistory: [
      {
        advisor: advisor._id,
        assignedAt: daysAgo(45),
        assignedBy: coordinator._id,
      },
    ],
  };

  if (!student) {
    student = new User({
      fullName: "Adel Oda",
      email: "adel.oda@student.guc.edu.eg",
      role: Role.STUDENT,
      isActive: true,
      passwordHash,
      studentProfile: studentProfileData,
    });
  } else {
    student.fullName = "Adel Oda";
    student.role = Role.STUDENT;
    student.isActive = true;
    student.passwordHash = passwordHash;
    student.studentProfile = {
      ...(student.studentProfile?.toObject ? student.studentProfile.toObject() : student.studentProfile),
      ...studentProfileData,
    };
  }
  await student.save();

  // 5. Ensure Courses and Offerings
  const courseConfigs = [
    { code: "CSEN 501", name: "Databases I", courseType: CourseType.CORE, lectureHours: 2, tutorialHours: 2, labHours: 2, majors: [Major.CS], recommendedSemester: 5, offeringSeasons: [Season.WINTER, Season.SPRING], createdBy: coordinator._id },
    { code: "CSEN 502", name: "Software Engineering", courseType: CourseType.CORE, lectureHours: 2, tutorialHours: 2, labHours: 0, majors: [Major.CS], recommendedSemester: 5, offeringSeasons: [Season.WINTER, Season.SPRING], createdBy: coordinator._id },
    { code: "CSEN 503", name: "Operating Systems", courseType: CourseType.CORE, lectureHours: 2, tutorialHours: 2, labHours: 2, majors: [Major.CS], recommendedSemester: 5, offeringSeasons: [Season.WINTER, Season.SPRING], createdBy: coordinator._id },
    { code: "MATH 501", name: "Linear Algebra", courseType: CourseType.CORE, lectureHours: 2, tutorialHours: 2, labHours: 0, majors: [Major.CS], recommendedSemester: 5, offeringSeasons: [Season.WINTER, Season.SPRING], createdBy: coordinator._id },
    { code: "CSEN 102", name: "Introduction to Computer Science", courseType: CourseType.CORE, lectureHours: 2, tutorialHours: 2, labHours: 2, majors: [Major.CS], recommendedSemester: 1, offeringSeasons: [Season.WINTER, Season.SPRING], createdBy: coordinator._id },
    { code: "PHYS 101", name: "Physics", courseType: CourseType.CORE, lectureHours: 3, tutorialHours: 2, labHours: 0, majors: [Major.CS], recommendedSemester: 1, offeringSeasons: [Season.WINTER, Season.SPRING], createdBy: coordinator._id },
  ];

  const courses = [];
  for (const cfg of courseConfigs) {
    let c = await Course.findOne({ code: cfg.code });
    if (!c) {
      c = await Course.create(cfg);
    }
    courses.push(c);
  }

  const courseMap = new Map(courses.map((c) => [c.code, c]));
  const termCourses = courses.filter((c) => ["CSEN 501", "CSEN 502", "CSEN 503", "MATH 501"].includes(c.code));

  // Ensure Offerings & SlotGroups for the courses in current term
  const offerings = [];
  const slotGroups = [];
  for (const c of termCourses) {
    let off = await CourseOffering.findOne({ course: c._id, term: term._id });
    if (!off) {
      off = await CourseOffering.create({ course: c._id, term: term._id, createdBy: coordinator._id, publicationStatus: "PUBLISHED" });
    }
    offerings.push(off);

    let slots = await SlotGroup.find({ offering: off._id });
    if (slots.length === 0) {
      slots = [
        await SlotGroup.create({
          offering: off._id,
          term: term._id,
          type: SlotType.LECTURE,
          groupNumber: 1,
          day: Day.SATURDAY,
          startTime: "08:15",
          endTime: "10:00",
          room: "H1",
          maxCapacity: 40,
          assignedCount: 15,
        }),
        await SlotGroup.create({
          offering: off._id,
          term: term._id,
          type: SlotType.TUTORIAL,
          groupNumber: 1,
          day: Day.MONDAY,
          startTime: "10:00",
          endTime: "11:45",
          room: "C7.201",
          maxCapacity: 25,
          assignedCount: 12,
        }),
        await SlotGroup.create({
          offering: off._id,
          term: term._id,
          type: SlotType.TUTORIAL,
          groupNumber: 2,
          day: Day.TUESDAY,
          startTime: "11:45",
          endTime: "01:30",
          room: "C7.202",
          maxCapacity: 25,
          assignedCount: 10,
        }),
      ];
    }
    slotGroups.push(...slots);
  }

  // 6. Schedule for Adel Oda (Advising Student, Ready for Student Review)
  const scheduleEntries = termCourses.map((course, idx) => {
    const off = offerings.find((o) => String(o.course) === String(course._id));
    const courseSlots = slotGroups.filter((s) => String(s.offering) === String(off?._id));
    const lec = courseSlots.find((s) => s.type === SlotType.LECTURE);
    const tut = courseSlots.find((s) => s.type === SlotType.TUTORIAL && s.groupNumber === 1);
    return {
      course: course._id,
      offering: off?._id,
      lectureSlot: lec?._id,
      tutorialSlot: tut?._id,
    };
  });

  let schedule = await Schedule.findOne({ student: student._id, term: term._id });
  if (!schedule) {
    schedule = await Schedule.create({
      student: student._id,
      term: term._id,
      scheduleType: ScheduleType.ADVISING,
      workflowStatus: AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW,
      entries: scheduleEntries,
      readyForReviewAt: daysAgo(3),
      readyForReviewBy: advisor._id,
      statusUpdatedAt: daysAgo(3),
    });
  } else {
    schedule.scheduleType = ScheduleType.ADVISING;
    schedule.workflowStatus = AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW;
    schedule.entries = scheduleEntries;
    schedule.readyForReviewAt = daysAgo(3);
    schedule.readyForReviewBy = advisor._id;
    schedule.statusUpdatedAt = daysAgo(3);
    await schedule.save();
  }

  // 7. Supporting Entities for Adel Oda
  // A. Slot Change Requests
  await SlotChangeRequest.deleteMany({ student: student._id, term: term._id });

  const csen501 = courseMap.get("CSEN 501") || courses[0];
  const csen501Off = offerings.find((o) => String(o.course) === String(csen501._id));
  const csen501Lec = slotGroups.find((s) => String(s.offering) === String(csen501Off?._id) && s.type === SlotType.LECTURE);

  const pendingSlotChange = await SlotChangeRequest.create({
    student: student._id,
    term: term._id,
    schedule: schedule._id,
    course: csen501._id,
    offering: csen501Off?._id,
    slotType: SlotType.LECTURE,
    currentSlot: csen501Lec._id,
    note: "Requesting a different lecture time due to conflict.",
    status: SlotChangeStatus.PENDING,
    statusUpdatedAt: daysAgo(2),
    createdAt: daysAgo(2),
  });

  const csen502 = courseMap.get("CSEN 502") || courses[1];
  const csen502Off = offerings.find((o) => String(o.course) === String(csen502._id));
  const csen502Tut = slotGroups.find((s) => String(s.offering) === String(csen502Off?._id) && s.type === SlotType.TUTORIAL);

  const withdrawnSlotChange = await SlotChangeRequest.create({
    student: student._id,
    term: term._id,
    schedule: schedule._id,
    course: csen502._id,
    offering: csen502Off?._id,
    slotType: SlotType.TUTORIAL,
    currentSlot: csen502Tut._id,
    note: "Requested earlier group, but conflict resolved.",
    status: SlotChangeStatus.WITHDRAWN,
    statusUpdatedAt: daysAgo(1),
    createdAt: daysAgo(3),
  });

  const math501 = courseMap.get("MATH 501") || courses[3] || courses[0];
  const math501Off = offerings.find((o) => String(o.course) === String(math501._id));
  const math501Tut1 = slotGroups.find((s) => String(s.offering) === String(math501Off?._id) && s.type === SlotType.TUTORIAL && s.groupNumber === 1);
  const math501Tut2 = slotGroups.find((s) => String(s.offering) === String(math501Off?._id) && s.type === SlotType.TUTORIAL && s.groupNumber === 2);

  const approvedSlotChange = await SlotChangeRequest.create({
    student: student._id,
    term: term._id,
    schedule: schedule._id,
    course: math501._id,
    offering: math501Off?._id,
    slotType: SlotType.TUTORIAL,
    currentSlot: math501Tut1?._id || csen501Lec._id,
    replacementSlot: math501Tut2?._id || math501Tut1?._id || csen501Lec._id,
    note: "Please move to tutorial group 2.",
    responseNote: "Approved, moved to group 2.",
    status: SlotChangeStatus.APPROVED,
    decidedBy: advisor._id,
    decidedAt: daysAgo(1),
    statusUpdatedAt: daysAgo(1),
    createdAt: daysAgo(4),
  });

  // B. Extra Hours Request
  await ExtraHoursRequest.deleteMany({ student: student._id, term: term._id });
  const extraHoursReq = await ExtraHoursRequest.create({
    student: student._id,
    term: term._id,
    schedule: schedule._id,
    requestedBy: advisor._id,
    entries: scheduleEntries,
    requestedHours: 3,
    standardAllowance: 18,
    totalHours: 21,
    amountCents: 450000,
    decision: ExtraHoursDecision.APPROVED,
    settlementOption: SettlementOption.INSTALLMENT,
    settlementStatus: SettlementStatus.DEFERRED,
    open: true,
    decisionBy: coordinator._id,
    responseNote: "Approved and deferred to next installment.",
    history: [
      { actor: advisor._id, action: "REQUESTED", note: "Student requested 3 extra credit hours." },
      { actor: coordinator._id, action: "APPROVED", note: "Approved 3 extra hours." },
    ],
  });

  // C. Mandatory Removal Request
  await MandatoryRemovalRequest.deleteMany({ student: student._id, term: term._id });
  const csen503 = courseMap.get("CSEN 503") || courses[2];
  const removalReq = await MandatoryRemovalRequest.create({
    student: student._id,
    term: term._id,
    course: csen503._id,
    reason: MandatoryRemovalReason.MAKEUP_ELIGIBILITY,
    note: "Student eligible for makeup exam.",
    status: RequestStatus.PENDING,
    statusUpdatedAt: daysAgo(2),
    requestedBy: advisor._id,
  });

  // D. Graduation Plan
  await GraduationPlan.deleteMany({ student: student._id });
  const gradPlan = await GraduationPlan.create({
    student: student._id,
    createdBy: advisor._id,
    status: GraduationPlanStatus.SUBMITTED,
    submittedAt: daysAgo(2),
    submittedBy: advisor._id,
    assignments: [
      { course: csen501._id, season: Season.SPRING, academicYear: "2026-2027" },
      { course: csen502._id, season: Season.WINTER, academicYear: "2027-2028" },
    ],
  });

  // E. Wallet and WalletTransaction
  let wallet = await Wallet.findOne({ student: student._id });
  if (!wallet) {
    wallet = await Wallet.create({
      student: student._id,
      balance: mongoose.Types.Decimal128.fromString("1500.00"),
      currency: "EGP",
    });
  } else {
    wallet.balance = mongoose.Types.Decimal128.fromString("1500.00");
    await wallet.save();
  }

  await WalletTransaction.deleteMany({ student: student._id });
  const walletTx = await WalletTransaction.create({
    wallet: wallet._id,
    student: student._id,
    type: WalletTxType.REFUND_CREDIT,
    amount: mongoose.Types.Decimal128.fromString("1500.00"),
    balanceAfter: mongoose.Types.Decimal128.fromString("1500.00"),
    related: { model: RelatedModel.PAYMENT, id: extraHoursReq._id },
    createdAt: daysAgo(3),
  });

  // F. Course Enrollments for Adel Oda (Past Terms + Current Term)
  await CourseEnrollment.deleteMany({ student: student._id });
  const csen102 = courses.find((c) => c.code === "CSEN 102") || courses[0];
  const phys101 = courses.find((c) => c.code === "PHYS 101") || courses[1];

  await CourseEnrollment.create([
    // Past Term 1 (2025-2026 Winter): 2 Passed, 1 Failed
    {
      student: student._id,
      course: csen102._id,
      term: pastTerm1._id,
      status: EnrollmentStatus.PASSED,
      creditHours: 4,
      results: [
        {
          sitting: ExamSitting.REGULAR,
          grade: Grade.A,
          gradePoints: 1.0,
          passed: true,
          recordedAt: daysAgo(180),
        },
      ],
    },
    {
      student: student._id,
      course: csen501._id,
      term: pastTerm1._id,
      status: EnrollmentStatus.FAILED,
      creditHours: 4,
      results: [
        {
          sitting: ExamSitting.REGULAR,
          grade: Grade.F,
          gradePoints: 5.0,
          passed: false,
          recordedAt: daysAgo(180),
        },
      ],
    },
    {
      student: student._id,
      course: csen502._id,
      term: pastTerm1._id,
      status: EnrollmentStatus.PASSED,
      creditHours: 4,
      results: [
        {
          sitting: ExamSitting.REGULAR,
          grade: Grade.Dp,
          gradePoints: 3.7,
          passed: true,
          recordedAt: daysAgo(180),
        },
      ],
    },
    // Past Term 2 (2025-2026 Spring): 2 Passed, 1 Failed (2nd consecutive probation term)
    {
      student: student._id,
      course: phys101._id,
      term: pastTerm2._id,
      status: EnrollmentStatus.PASSED,
      creditHours: 4,
      results: [
        {
          sitting: ExamSitting.REGULAR,
          grade: Grade.B,
          gradePoints: 2.0,
          passed: true,
          recordedAt: daysAgo(90),
        },
      ],
    },
    {
      student: student._id,
      course: csen503._id,
      term: pastTerm2._id,
      status: EnrollmentStatus.FAILED,
      creditHours: 4,
      results: [
        {
          sitting: ExamSitting.REGULAR,
          grade: Grade.F,
          gradePoints: 5.0,
          passed: false,
          recordedAt: daysAgo(90),
        },
      ],
    },
    {
      student: student._id,
      course: math501._id,
      term: pastTerm2._id,
      status: EnrollmentStatus.PASSED,
      creditHours: 4,
      results: [
        {
          sitting: ExamSitting.REGULAR,
          grade: Grade.D,
          gradePoints: 4.0,
          passed: true,
          recordedAt: daysAgo(90),
        },
      ],
    },
    // Current Term (2026-2027 Winter): In Progress enrollments
    {
      student: student._id,
      course: csen501._id,
      term: term._id,
      status: EnrollmentStatus.IN_PROGRESS,
      creditHours: 4,
      results: [],
    },
    {
      student: student._id,
      course: csen502._id,
      term: term._id,
      status: EnrollmentStatus.IN_PROGRESS,
      creditHours: 4,
      results: [],
    },
    {
      student: student._id,
      course: math501._id,
      term: term._id,
      status: EnrollmentStatus.IN_PROGRESS,
      creditHours: 4,
      results: [],
    },
  ]);

  // G. EmailLog for Requirement 118 (Probation Warning Email)
  await EmailLog.deleteMany({ recipients: student._id, template: EmailTemplate.PROBATION_TERMINATION_WARNING });
  const termLabel = `${term.season} ${term.academicYear}`;
  await EmailLog.create({
    recipients: [student._id],
    toSnapshot: [student.email],
    subject: `Academic Probation Warning — ${termLabel}`,
    template: EmailTemplate.PROBATION_TERMINATION_WARNING,
    relatedEntityType: "AcademicTerm",
    relatedEntityId: term._id,
    sentBy: coordinator._id,
    sentAt: daysAgo(2),
    status: "SENT",
  });

  // 8. Notifications Seeding
  // Clean prior notifications for test users
  await Notification.deleteMany({
    recipient: { $in: [student._id, advisor._id, coordinator._id] },
  });

  const dummyExitExamId = new mongoose.Types.ObjectId();
  const dummyReversalId = new mongoose.Types.ObjectId();

  // --- REQ 117: Student Notifications for Adel Oda ---
  const studentNotifications = [
    {
      recipient: student._id,
      type: NotificationType.ADVISING_SCHEDULE_READY_FOR_REVIEW,
      title: "Advising schedule ready for review",
      message: "Your academic advisor Nada Fawzy has prepared your draft schedule for review.",
      related: { model: RelatedModel.SCHEDULE, id: schedule._id },
      isRead: false,
      createdAt: daysAgo(3),
    },
    {
      recipient: student._id,
      type: NotificationType.SLOT_CHANGE_DECIDED,
      title: "Slot-change request approved",
      message: "Your slot-change request for MATH 501 has been approved.",
      related: { model: RelatedModel.SLOT_CHANGE_REQUEST, id: approvedSlotChange._id },
      isRead: false,
      createdAt: daysAgo(2),
    },
    {
      recipient: student._id,
      type: NotificationType.SCHEDULE_PROCESSED,
      title: "Schedule processed",
      message: "Your advising schedule has been approved and processed for the upcoming semester.",
      related: { model: RelatedModel.SCHEDULE, id: schedule._id },
      isRead: true,
      createdAt: daysAgo(10),
    },
    {
      recipient: student._id,
      type: NotificationType.SCHEDULE_REOPENED,
      title: "Schedule reopened",
      message: "Your processed schedule has been reopened by your advisor for adjustments.",
      related: { model: RelatedModel.SCHEDULE, id: schedule._id },
      isRead: false,
      createdAt: daysAgo(4),
    },
    {
      recipient: student._id,
      type: NotificationType.EXTRA_HOURS_DECIDED,
      title: "Extra-hours request approved",
      message: "Your extra-hours request for 3 credit hours has been approved.",
      related: { model: RelatedModel.EXTRA_HOURS_REQUEST, id: extraHoursReq._id },
      isRead: false,
      createdAt: daysAgo(2),
    },
    {
      recipient: student._id,
      type: NotificationType.PAYMENT_COMPLETED,
      title: "Payment completed",
      message: "Your payment of 4,500 EGP for extra credit hours has been processed successfully.",
      related: { model: RelatedModel.PAYMENT, id: extraHoursReq._id },
      isRead: false,
      createdAt: daysAgo(2),
    },
    {
      recipient: student._id,
      type: NotificationType.CHARGE_DEFERRED,
      title: "Charge deferred",
      message: "Your extra-hours charge of 4,500 EGP has been deferred to your next tuition installment.",
      related: { model: RelatedModel.PAYMENT, id: extraHoursReq._id },
      isRead: false,
      createdAt: daysAgo(2),
    },
    {
      recipient: student._id,
      type: NotificationType.REFUND_ISSUED,
      title: "Refund issued",
      message: "A refund of 1,500 EGP has been credited to your university wallet balance.",
      related: { model: RelatedModel.PAYMENT, id: walletTx._id },
      isRead: false,
      createdAt: daysAgo(1),
    },
    {
      recipient: student._id,
      type: NotificationType.GRADUATION_PLAN_DECIDED,
      title: "Graduation plan accepted",
      message: "Your graduation plan has been accepted by the program coordinator.",
      related: { model: RelatedModel.GRADUATION_PLAN, id: gradPlan._id },
      isRead: false,
      createdAt: daysAgo(1),
    },
    {
      recipient: student._id,
      type: NotificationType.EXIT_EXAM_DECIDED,
      title: "Exit-exam request approved",
      message: "Your exit-exam request for CSEN 501 has been approved.",
      related: { model: RelatedModel.EXIT_EXAM_REQUEST, id: dummyExitExamId },
      isRead: false,
      createdAt: daysAgo(1),
    },
    // Also include group-based schedule swap events (Req 117)
    {
      recipient: student._id,
      type: NotificationType.SWAP_REQUEST_OPEN,
      title: "Schedule swap request open",
      message: "Your request to swap to group 3 is now open and awaiting a matching student.",
      related: { model: RelatedModel.SCHEDULE, id: schedule._id },
      isRead: true,
      createdAt: daysAgo(5),
    },
    {
      recipient: student._id,
      type: NotificationType.SWAP_COMPLETED,
      title: "Schedule swap completed",
      message: "Your group-based schedule swap to group 3 (T3) is complete.",
      related: { model: RelatedModel.SCHEDULE, id: schedule._id },
      isRead: true,
      createdAt: daysAgo(4),
    },
  ];

  // --- REQ 119: Advisor Notifications for Nada Fawzy ---
  const advisorNotifications = [
    {
      recipient: advisor._id,
      type: NotificationType.ADVISOR_STUDENT_ASSIGNED,
      title: "Advising student assigned",
      message: "You have been assigned Adel Oda (58-00001) as an advising student.",
      related: { model: RelatedModel.USER, id: student._id },
      isRead: false,
      createdAt: daysAgo(5),
    },
    {
      recipient: advisor._id,
      type: NotificationType.SLOT_CHANGE_SUBMITTED,
      title: "Slot-change request submitted",
      message: "Adel Oda (58-00001) submitted a slot-change request for CSEN 501.",
      related: { model: RelatedModel.SLOT_CHANGE_REQUEST, id: pendingSlotChange._id },
      isRead: false,
      createdAt: daysAgo(2),
    },
    {
      recipient: advisor._id,
      type: NotificationType.SLOT_CHANGE_WITHDRAWN,
      title: "Slot-change request withdrawn",
      message: "Adel Oda (58-00001) withdrew their slot-change request for CSEN 502.",
      related: { model: RelatedModel.SLOT_CHANGE_REQUEST, id: withdrawnSlotChange._id },
      isRead: false,
      createdAt: daysAgo(1),
    },
    // REQ 121: Advisor Deadline Reminder
    {
      recipient: advisor._id,
      type: NotificationType.ADVISING_DEADLINE_REMINDER,
      title: "Advising deadline reminder",
      message: "Reminder: The advising deadline is in 3 days. Assigned student Adel Oda (58-00001) has an open schedule in Ready for Student Review.",
      related: { model: RelatedModel.SCHEDULE, id: schedule._id },
      dedupeKey: `advising-reminder-${term._id}-adel-oda-${advisor._id}`,
      isRead: false,
      createdAt: daysAgo(1),
    },
  ];

  // --- REQ 120: Coordinator Notifications for Mona Hassan ---
  const coordinatorNotifications = [
    {
      recipient: coordinator._id,
      type: NotificationType.GRADUATION_PLAN_SUBMITTED,
      title: "Graduation plan submitted",
      message: "A graduation plan for Adel Oda (58-00001) has been submitted and requires review.",
      related: { model: RelatedModel.GRADUATION_PLAN, id: gradPlan._id },
      isRead: false,
      createdAt: daysAgo(2),
    },
    {
      recipient: coordinator._id,
      type: NotificationType.EXIT_EXAM_ACTION_REQUIRED,
      title: "Exit-exam request requires action",
      message: "An exit-exam request for CSEN 501 for Adel Oda (58-00001) requires coordinator action.",
      related: { model: RelatedModel.USER, id: student._id },
      isRead: false,
      createdAt: daysAgo(2),
    },
    {
      recipient: coordinator._id,
      type: NotificationType.MANDATORY_REMOVAL_ACTION_REQUIRED,
      title: "Removal request action required",
      message: "A mandatory-course removal request for CSEN 503 for Adel Oda (58-00001) requires coordinator action.",
      related: { model: RelatedModel.MANDATORY_REMOVAL_REQUEST, id: removalReq._id },
      isRead: false,
      createdAt: daysAgo(2),
    },
    {
      recipient: coordinator._id,
      type: NotificationType.EXTRA_HOURS_ACTION_REQUIRED,
      title: "Extra-hours action required",
      message: "An extra-hours request (3 credit hours) for Adel Oda (58-00001) requires coordinator action.",
      related: { model: RelatedModel.EXTRA_HOURS_REQUEST, id: extraHoursReq._id },
      isRead: false,
      createdAt: daysAgo(2),
    },
    {
      recipient: coordinator._id,
      type: NotificationType.FINANCIAL_REVERSAL_ACTION_REQUIRED,
      title: "Financial reversal action required",
      message: "A financial-reversal request (1,500 EGP) for Adel Oda (58-00001) requires coordinator action.",
      related: { model: RelatedModel.USER, id: student._id },
      isRead: false,
      createdAt: daysAgo(1),
    },
    // REQ 121: Coordinator Deadline Reminder
    {
      recipient: coordinator._id,
      type: NotificationType.ADVISING_DEADLINE_REMINDER,
      title: "Advising deadline reminder",
      message: "Reminder: The advising deadline is in 3 days. Open advising schedules remain for Adel Oda (58-00001) and other advising students.",
      related: { model: RelatedModel.SCHEDULE, id: schedule._id },
      dedupeKey: `advising-reminder-${term._id}-adel-oda-${coordinator._id}`,
      isRead: false,
      createdAt: daysAgo(1),
    },
  ];

  await Notification.insertMany([
    ...studentNotifications,
    ...advisorNotifications,
    ...coordinatorNotifications,
  ]);

  return {
    student: {
      id: String(student._id),
      email: student.email,
      fullName: student.fullName,
      studentId: student.studentProfile.studentId,
      notificationsCount: studentNotifications.length,
    },
    advisor: {
      id: String(advisor._id),
      email: advisor.email,
      fullName: advisor.fullName,
      notificationsCount: advisorNotifications.length,
    },
    coordinator: {
      id: String(coordinator._id),
      email: coordinator.email,
      fullName: coordinator.fullName,
      notificationsCount: coordinatorNotifications.length,
    },
    probationWarningEmail: {
      template: EmailTemplate.PROBATION_TERMINATION_WARNING,
      to: student.email,
      subject: `Academic Probation Warning — ${termLabel}`,
    },
  };
}

module.exports = { seedAdelOdaData };

// If executed directly with node
if (require.main === module) {
  const connectDB = require("../config/db");
  (async () => {
    try {
      await connectDB();
      const result = await seedAdelOdaData();
      console.log("Adel Oda test data seeded successfully:", JSON.stringify(result, null, 2));
    } catch (err) {
      console.error("Failed to seed Adel Oda data:", err);
      process.exitCode = 1;
    } finally {
      await mongoose.disconnect();
    }
  })();
}
