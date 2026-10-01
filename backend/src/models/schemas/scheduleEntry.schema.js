const { Schema, ref } = require("./schemaUtils");

// SchemaPlan.md embedded type: ScheduleEntry.
module.exports = new Schema(
  {
    offering: ref("CourseOffering", true),
    course: ref("Course", true),
    lectureSlot: ref("SlotGroup"),
    tutorialSlot: ref("SlotGroup"),
    labSlot: ref("SlotGroup"),
  },
  { _id: false },
);
