/**
 * @file index.js
 * @description Defines the system-wide enumerations used across various models to ensure consistency.
 */

/**
 * Utility function to create an immutable object where keys and values are identical.
 *
 * @param {string[]} items - Array of strings to be used as keys and values.
 * @returns {Readonly<Object>} An immutable object mapping each item to itself.
 */
const values = (items) =>
  Object.freeze(Object.fromEntries(items.map((item) => [item, item])));

module.exports = Object.freeze({
  ExtraHoursDecision: values([
    "PENDING",
    "APPROVED",
    "REJECTED",
    "WITHDRAWN",
    "CANCELLED",
  ]),
  SettlementOption: values(["NONE", "WALLET", "GATEWAY", "INSTALLMENT"]),
  SettlementStatus: values([
    "NOT_APPLICABLE",
    "AWAITING_PAYMENT_CHOICE",
    "PROCESSING",
    "PAID",
    "DEFERRED",
    "FAILED",
    "CANCELLED",
    "REFUNDED",
  ]),
  InstallmentStatus: values(["OPEN", "CLOSED"]),
  GatewayStatus: values(["PROCESSING", "PAID", "FAILED", "CANCELLED"]),
  Role: values(["STUDENT", "ADVISOR", "COORDINATOR", "ADMINISTRATOR"]),
  StudentType: values(["NORMAL", "ADVISING"]),
  Faculty: values(["MET"]),
  Major: values(["CS", "DMET"]),
  AcademicStanding: values(["PROBATION", "GOOD_ACADEMIC_STANDING"]),
  AdvisingStatus: values(["ACTIVE", "REMOVED"]),
  AdvisingReason: values([
    "PROBATION",
    "FAILED_COURSES",
    "UNATTENDED_COURSES",
    "UNDECLARED_MAJOR",
    "TRANSFER",
  ]),
  Season: values(["WINTER", "SPRING", "SUMMER"]),
  // The bachelor project is taken in Winter or Spring only (Req 60).
  BachelorProjectSeason: values(["WINTER", "SPRING"]),
  CourseType: values(["CORE", "ELECTIVE", "HUMA"]),
  PublicationStatus: values(["PUBLISHED", "UNPUBLISHED"]),
  SlotType: values(["LECTURE", "TUTORIAL", "LAB"]),
  Day: values([
    "SATURDAY",
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
  ]),
  ScheduleType: values(["STANDARD", "ADVISING"]),
  NormalWorkflowStatus: values([
    "SCHEDULE_ASSIGNED",
    "SWAP_REQUEST_OPEN",
    "SWAP_COMPLETED",
    "SWAP_WITHDRAWN",
    "SWAP_EXPIRED",
  ]),
  AdvisingWorkflowStatus: values([
    "NOT_STARTED",
    "DRAFT",
    "READY_FOR_STUDENT_REVIEW",
    "CHANGE_REQUEST_PENDING",
    "PENDING_APPROVAL",
    "AWAITING_PAYMENT_CHOICE",
    "DEFERRED_TO_NEXT_INSTALLMENT",
    "READY_TO_PROCESS",
    "PROCESSED",
    "REOPENED",
  ]),
  EnrollmentStatus: values(["IN_PROGRESS", "PASSED", "FAILED", "UNATTENDED"]),
  ExamSitting: values(["REGULAR", "FIRST_MAKEUP", "SECOND_MAKEUP"]),
  Grade: values([
    "Ap",
    "A",
    "Am",
    "Bp",
    "B",
    "Bm",
    "Cp",
    "C",
    "Cm",
    "Dp",
    "D",
    "Dm",
    "F",
  ]),
  PreferenceKind: values([
    "PREFERRED_DAY",
    "AVOIDED_DAY",
    "PREFERRED_TIME_RANGE",
    "AVOIDED_TIME_RANGE",
    "PREFERRED_GROUP",
    "DESIRED_DAY_OFF",
  ]),
  WalletTxType: values(["REFUND_CREDIT", "PAYMENT_DEBIT"]),
  RelatedModel: values([
    "REQUEST",
    "PAYMENT",
    "SCHEDULE",
    "SWAP_REQUEST",
    "SLOT_CHANGE_REQUEST",
    "EXTRA_HOURS_REQUEST",
    "MANDATORY_REMOVAL_REQUEST",
    "GRADUATION_PLAN",
    "EXIT_EXAM_REQUEST",
    "FINANCIAL_REVERSAL_REQUEST",
    "ROOM_REQUEST",
    "USER",
    "TERM",
  ]),
  NotificationType: values([
    // Normal Student (StudentType.NORMAL) — Req 117
    "SWAP_REQUEST_OPEN",
    "SWAP_COMPLETED",
    // Advising Student (StudentType.ADVISING) — Req 117
    "ADVISING_SCHEDULE_READY_FOR_REVIEW",
    "SLOT_CHANGE_DECIDED",
    "SCHEDULE_PROCESSED",
    "SCHEDULE_REOPENED",
    "EXTRA_HOURS_DECIDED",
    "PAYMENT_COMPLETED",
    "CHARGE_DEFERRED",
    "REFUND_ISSUED",
    "GRADUATION_PLAN_DECIDED",
    "EXIT_EXAM_DECIDED",
    // Room reservations: every student, normal or advising
    "ROOM_REQUEST_DECIDED",
    // Advisor — Req 119, Req 121
    "ADVISOR_STUDENT_ASSIGNED",
    "SLOT_CHANGE_SUBMITTED",
    "SLOT_CHANGE_WITHDRAWN",
    // Coordinator — Req 120, Req 121
    "GRADUATION_PLAN_SUBMITTED",
    "EXIT_EXAM_ACTION_REQUIRED",
    "MANDATORY_REMOVAL_ACTION_REQUIRED",
    "EXTRA_HOURS_ACTION_REQUIRED",
    "FINANCIAL_REVERSAL_ACTION_REQUIRED",
    "ROOM_REQUEST_ACTION_REQUIRED",
    // Shared Advisor + Coordinator — Req 121
    "ADVISING_DEADLINE_REMINDER",
  ]),
  EmailTemplate: values([
    "PASSWORD_RESET_OTP",
    "ADVISOR_ADDED",
    "ADVISOR_REMOVED",
    "PROBATION_TERMINATION_WARNING",
    "CUSTOM",
  ]),
  RequestStatus: values(["PENDING", "APPROVED", "REJECTED"]),
  // A student can also withdraw a pending slot-change request (Req 42).
  SlotChangeStatus: values(["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"]),
  MandatoryRemovalReason: values([
    "MAKEUP_ELIGIBILITY",
    "DEFERRAL_OVER_157_HOURS",
    "DEFERRAL_RESTRICTED_PAIR",
  ]),
  // Req 108: why an advising student's one failed course can't be repeated before graduation.
  ExitExamReason: values(["NOT_OFFERED", "NO_VALID_PLACEMENT", "OTHER"]),
  // Room reservations: the kinds of room a student can ask for. Capacity is fixed per type (config/roomCatalogue.js).
  RoomType: values([
    "LECTURE_ROOM",
    "COMPUTER_LAB",
    "ELECTRONICS_LAB",
    "CIRCUITS_LAB",
    "CHEMISTRY_LAB",
    "PHYSICS_LAB",
  ]),
  RoomRequestReason: values(["PROJECT", "STUDY", "OFFICE_HOURS", "OTHER"]),
  // Cancelled: the student took back a request that was still pending.
  RoomRequestStatus: values(["PENDING", "APPROVED", "REJECTED", "CANCELLED"]),
  CalendarProvider: values(["GOOGLE"]),
  // A rejected plan goes back to DRAFT (Req 113), so there is no REJECTED status.
  GraduationPlanStatus: values(["DRAFT", "SUBMITTED", "ACCEPTED"]),
  // Each submission of a plan keeps its own outcome, so REJECTED exists here.
  GraduationPlanSubmissionStatus: values(["SUBMITTED", "ACCEPTED", "REJECTED"]),
  PendingRequestType: values([
    "MANDATORY_REMOVAL",
    "EXTRA_HOURS",
    "SLOT_CHANGE",
    "GROUP_SWAP",
    "GRADUATION_PLAN",
    "EXIT_EXAM",
    "FINANCIAL_REVERSAL",
  ]),
  // Peer tutoring (SchemaPlan.md section 9): students teaching each other.
  // A new offer waits for a coordinator (PENDING); approved ones are ACTIVE or PAUSED.
  PeerTutorOfferStatus: values(["PENDING", "ACTIVE", "PAUSED", "REJECTED"]),
  PeerSessionStatus: values(["SCHEDULED", "CANCELLED"]),
  PeerSessionMode: values(["IN_PERSON", "ONLINE"]),
  StudyPartnerStatus: values([
    "PENDING",
    "ACCEPTED",
    "DECLINED",
    "CANCELLED",
    "ENDED",
  ]),
  // Messaging (SchemaPlan.md section 10).
  ConversationType: values(["DIRECT", "PEER_SESSION"]),
  ConversationMemberState: values(["ACTIVE", "LEFT", "DELETED"]),
  BlockingParty: values([
    "STUDENT",
    "ADVISOR",
    "COORDINATOR",
    "FINANCE",
    "SYSTEM",
    "NONE",
  ]),
  AssistantMessageRole: values(["USER", "ASSISTANT"]),
  AssistantReplyMood: values(["ok", "bad", "plain"]),
});
