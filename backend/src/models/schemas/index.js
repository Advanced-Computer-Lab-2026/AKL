/**
 * @file index.js
 * @description Central entry point for all embedded Mongoose schemas, exporting them for use in main models.
 */

module.exports = {
  AdvisorAssignment: require("./advisorAssignment.schema"),
  StudentProfile: require("./studentProfile.schema"),
  AdvisorProfile: require("./advisorProfile.schema"),
  EligibleGroup: require("./eligibleGroup.schema"),
  ScheduleEntry: require("./scheduleEntry.schema"),
  BachelorProject: require("./bachelorProject.schema"),
  PreferenceItem: require("./preferenceItem.schema"),
  ExamResult: require("./examResult.schema"),
  ActorSnapshot: require("./actorSnapshot.schema"),
  RelatedEntity: require("./relatedEntity.schema"),
  CalendarSyncedEvent: require("./calendarSyncedEvent.schema"),
  PeerSessionAttendee: require("./peerSessionAttendee.schema"),
  ConversationMember: require("./conversationMember.schema"),
};
