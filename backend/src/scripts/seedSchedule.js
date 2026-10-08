/**
 * @file seedSchedule.js
 * @description Dev schedule data: one term, four CS semester-5 courses, a published group-1
 * template, and Sara Ahmed assigned to it through the real service. Idempotent.
 */

const { AcademicTerm, Course, CourseOffering, SlotGroup, ScheduleTemplate, User } = require("../models");
const { assignStudentToGroup } = require("../services/schedule.service");

const COURSES = [
  { code: "CSEN 501", name: "Data Structures", slots: [["LECTURE", "SUNDAY", "08:30", "10:00", "H3"], ["TUTORIAL", "TUESDAY", "10:15", "11:45", "C7.01"], ["LAB", "THURSDAY", "08:30", "10:00", "B1.12"]] },
  { code: "MATH 503", name: "Linear Algebra", slots: [["LECTURE", "MONDAY", "10:15", "11:45", "H5"], ["TUTORIAL", "WEDNESDAY", "08:30", "10:00", "C5.02"]] },
  { code: "DMET 501", name: "Academic Writing", slots: [["LECTURE", "TUESDAY", "13:15", "14:45", "H2"]] },
  { code: "PHYS 502", name: "Physics II", slots: [["LECTURE", "WEDNESDAY", "11:45", "13:15", "H4"], ["LAB", "SATURDAY", "10:15", "11:45", "B2.03"]] },
];

const seedSchedule = async (coordinator) => {
  const by = { createdBy: coordinator._id };
  const term = await AcademicTerm.findOneAndUpdate(
    { academicYear: "2026/2027", season: "WINTER" },
    {
      $setOnInsert: {
        termStart: new Date("2026-09-01"),
        termEnd: new Date("2027-01-31"),
        teachingStart: new Date("2026-09-20"),
        teachingEnd: new Date("2027-01-10"),
        advisingDeadline: new Date("2026-10-15"),
        swapDeadline: new Date("2026-10-30"),
        ...by,
      },
    },
    { upsert: true, new: true },
  );

  const entries = [];
  for (const { code, name, slots } of COURSES) {
    const course = await Course.findOneAndUpdate(
      { code, majors: "CS", recommendedSemester: 5 },
      { $setOnInsert: { name, creditHours: 3, courseType: "CORE", offeringSeasons: ["WINTER"], ...by } },
      { upsert: true, new: true },
    );
    const offering = await CourseOffering.findOneAndUpdate(
      { course: course._id, term: term._id },
      { $setOnInsert: { publicationStatus: "PUBLISHED", ...by } },
      { upsert: true, new: true },
    );
    const entry = { offering: offering._id, course: course._id };
    for (const [type, day, startTime, endTime, room] of slots) {
      // $setOnInsert keeps assignedCount from being reset on re-seed.
      const slot = await SlotGroup.findOneAndUpdate(
        { offering: offering._id, type, groupNumber: 1 },
        { $setOnInsert: { term: term._id, day, startTime, endTime, room, maxCapacity: 40 } },
        { upsert: true, new: true },
      );
      entry[`${type.toLowerCase()}Slot`] = slot._id;
    }
    entries.push(entry);
  }

  await ScheduleTemplate.findOneAndUpdate(
    { term: term._id, major: "CS", semester: 5, groupNumber: 1 },
    { $setOnInsert: { entries, publicationStatus: "PUBLISHED", ...by } },
    { upsert: true },
  );

  const sara = await User.findOne({ email: "sara.ahmed@student.guc.edu.eg" });
  await assignStudentToGroup(coordinator, sara._id, 1);
  console.log("Seeded schedule: Sara Ahmed -> CS semester 5, group 1.");
};

module.exports = seedSchedule;
