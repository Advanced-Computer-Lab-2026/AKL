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
const values = (items) => Object.freeze(Object.fromEntries(items.map((item) => [item, item])));

module.exports = Object.freeze({
  ExtraHoursDecision: values(['PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN', 'CANCELLED']),
  SettlementOption: values(['NONE', 'WALLET', 'GATEWAY', 'INSTALLMENT']),
  SettlementStatus: values(['NOT_APPLICABLE', 'AWAITING_PAYMENT_CHOICE', 'PROCESSING', 'PAID', 'DEFERRED', 'FAILED', 'CANCELLED', 'REFUNDED']),
  InstallmentStatus: values(['OPEN', 'CLOSED']),
  GatewayStatus: values(['PROCESSING', 'PAID', 'FAILED', 'CANCELLED']),
  Role: values(['STUDENT', 'ADVISOR', 'COORDINATOR', 'ADMINISTRATOR']),
  StudentType: values(['NORMAL', 'ADVISING']),
  Faculty: values(['MET']),
  Major: values(['CS', 'DMET']),
  AcademicStanding: values(['PROBATION', 'GOOD_ACADEMIC_STANDING']),
  AdvisingStatus: values(['ACTIVE', 'REMOVED']),
  AdvisingReason: values(['PROBATION', 'FAILED_COURSES', 'UNATTENDED_COURSES', 'UNDECLARED_MAJOR', 'TRANSFER']),
  Season: values(['WINTER', 'SPRING', 'SUMMER']),
  CourseType: values(['CORE', 'ELECTIVE', 'HUMA']),
  PublicationStatus: values(['PUBLISHED', 'UNPUBLISHED']),
  SlotType: values(['LECTURE', 'TUTORIAL', 'LAB']),
  Day: values(['SATURDAY', 'SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY']),
  ScheduleType: values(['STANDARD', 'ADVISING']),
  NormalWorkflowStatus: values(['SCHEDULE_ASSIGNED', 'SWAP_REQUEST_OPEN', 'SWAP_COMPLETED', 'SWAP_WITHDRAWN', 'SWAP_EXPIRED']),
  AdvisingWorkflowStatus: values(['NOT_STARTED', 'DRAFT', 'READY_FOR_STUDENT_REVIEW', 'CHANGE_REQUEST_PENDING', 'PENDING_APPROVAL', 'AWAITING_PAYMENT_CHOICE', 'DEFERRED_TO_NEXT_INSTALLMENT', 'READY_TO_PROCESS', 'PROCESSED', 'REOPENED']),
  EnrollmentStatus: values(['IN_PROGRESS', 'PASSED', 'FAILED', 'UNATTENDED']),
  ExamSitting: values(['REGULAR', 'FIRST_MAKEUP', 'SECOND_MAKEUP']),
  Grade: values(['Ap', 'A', 'Am', 'Bp', 'B', 'Bm', 'Cp', 'C', 'Cm', 'Dp', 'D', 'Dm', 'F']),
  PreferenceKind: values(['PREFERRED_DAY', 'AVOIDED_DAY', 'PREFERRED_TIME_RANGE', 'AVOIDED_TIME_RANGE', 'PREFERRED_GROUP', 'DESIRED_DAY_OFF']),
  WalletTxType: values(['REFUND_CREDIT', 'PAYMENT_DEBIT']),
  RelatedModel: values(['REQUEST', 'PAYMENT']),
  RequestStatus: values(['PENDING', 'APPROVED', 'REJECTED']),
  MandatoryRemovalReason: values(['MAKEUP_ELIGIBILITY', 'DEFERRAL_OVER_157_HOURS', 'DEFERRAL_RESTRICTED_PAIR']),
  // A rejected plan goes back to DRAFT (Req 113), so there is no REJECTED status.
  GraduationPlanStatus: values(['DRAFT', 'SUBMITTED', 'ACCEPTED']),
});
