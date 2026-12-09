/**
 * @file index.js
 * @description Central entry point for all Mongoose models, exporting them as a single object.
 */

module.exports = {
  ScheduleSwapRequest: require("./ScheduleSwapRequest.model"),
  ExtraHoursRequest: require("./ExtraHoursRequest.model"),
  AdvisingAssessment: require("./AdvisingAssessment.model"),
  UniversityInstallment: require("./UniversityInstallment.model"),
  ExtraHoursSettlement: require("./ExtraHoursSettlement.model"),
  GatewayAttempt: require("./GatewayAttempt.model"),

  User: require("./User.model"),
  PasswordResetOtp: require("./PasswordResetOtp.model"),
  Notification: require("./Notification.model"),
  MailingList: require("./MailingList.model"),
  EmailLog: require("./EmailLog.model"),
  ActivityLog: require("./ActivityLog.model"),
  AcademicTerm: require("./AcademicTerm.model"),
  Course: require("./Course.model"),
  Instructor: require("./Instructor.model"),
  CourseOffering: require("./CourseOffering.model"),
  SlotGroup: require("./SlotGroup.model"),
  GroupSchedule: require("./GroupSchedule.model"),
  ScheduleTemplate: require("./ScheduleTemplate.model"),
  Schedule: require("./Schedule.model"),
  SchedulingPreference: require("./SchedulingPreference.model"),
  CourseEnrollment: require("./CourseEnrollment.model"),
  MandatoryRemovalRequest: require("./MandatoryRemovalRequest.model"),
  SlotChangeRequest: require("./SlotChangeRequest.model"),
  GraduationPlan: require("./GraduationPlan.model"),
  GraduationPlanSubmission: require("./GraduationPlanSubmission.model"),
  ExitExamRequest: require("./ExitExamRequest.model"),
  Wallet: require("./Wallet.model"),
  WalletTransaction: require("./WalletTransaction.model"),
  CalendarConnection: require("./CalendarConnection.model"),
  AssistantSession: require("./AssistantSession.model"),
  PeerTutorOffer: require("./PeerTutorOffer.model"),
  PeerTutoringSession: require("./PeerTutoringSession.model"),
  PeerTutoringReview: require("./PeerTutoringReview.model"),
  PeerTutoringProfile: require("./PeerTutoringProfile.model"),
  StudyPartnerRequest: require("./StudyPartnerRequest.model"),
};
