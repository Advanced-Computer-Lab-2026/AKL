/**
 * @file seedSchedule.js
 * @description Dev schedule catalogue (see seedCatalogue.js): courses for every semester, their
 * offerings and many lecture / tutorial / lab slots, group schedules and their templates, and one
 * student assigned to a template through the real service. Idempotent; runs after the mock term exists.
 */

const {
  AcademicTerm,
  Course,
  CourseOffering,
  SlotGroup,
  ScheduleTemplate,
  User,
} = require("../models");
const { assignStudentToGroup } = require("../services/schedule.service");
const { MOCK_TERM } = require("./seedData");

const COURSES = [
  {
    code: "CSEN 501",
    name: "Data Structures",
    majors: ["CS", "DMET"],
    slots: [
      ["LECTURE", "SUNDAY", "08:30", "10:00", "H3"],
      ["TUTORIAL", "TUESDAY", "10:15", "11:45", "C7.01"],
      ["LAB", "THURSDAY", "08:30", "10:00", "B1.12"],
    ],
  },
  {
    code: "MATH 503",
    name: "Linear Algebra",
    majors: ["CS"],
    slots: [
      ["LECTURE", "MONDAY", "10:15", "11:45", "H5"],
      ["TUTORIAL", "WEDNESDAY", "08:30", "10:00", "C5.02"],
    ],
  },
  {
    code: "DMET 501",
    name: "Academic Writing",
    majors: ["CS"],
    slots: [["LECTURE", "TUESDAY", "13:15", "14:45", "H2"]],
  },
  {
    code: "PHYS 502",
    name: "Physics II",
    majors: ["CS"],
    slots: [
      ["LECTURE", "WEDNESDAY", "11:45", "13:15", "H4"],
      ["LAB", "SATURDAY", "10:15", "11:45", "B2.03"],
    ],
  },
];

const seedSchedule = async (coordinator) => {
  const by = { createdBy: coordinator._id };
  const { academicYear, season, ...dates } = MOCK_TERM;
  const term = await AcademicTerm.findOneAndUpdate(
    { academicYear, season },
    { $setOnInsert: { ...dates, ...by } },
    { upsert: true, new: true },
  );

  const entries = [];
  for (const { code, name, majors, slots } of COURSES) {
    const course = await Course.findOneAndUpdate(
      { code, majors, recommendedSemester: 5 },
      {
        $setOnInsert: {
          name,
          creditHours: 3,
          courseType: "CORE",
          offeringSeasons: ["WINTER"],
          ...by,
        },
      },
      { upsert: true, new: true },
    );
    const offering = await CourseOffering.findOneAndUpdate(
      { course: course._id, term: term._id },
      { $setOnInsert: { publicationStatus: "PUBLISHED", ...by } },
      { upsert: true, returnDocument: "after" },
    );
  }

  // $setOnInsert keeps an existing slot, and its assignedCount, as it is on a re-seed.
  const slotId = new Map();
  for (const {
    courseCode,
    type,
    groupNumber,
    maxCapacity,
    ...when
  } of catalogue.slots) {
    const slot = await SlotGroup.findOneAndUpdate(
      { offering: offeringByCode[courseCode]._id, type, groupNumber },
      { $setOnInsert: { term: term._id, maxCapacity, ...when } },
      { upsert: true, returnDocument: "after" },
    );
    slotId.set(`${courseCode}|${type}|${groupNumber}`, slot._id);
  }

  const toEntry = ({ courseCode, ...slots }) => {
    const entry = {
      offering: offeringByCode[courseCode]._id,
      course: courseByCode[courseCode]._id,
    };
    for (const [field, ref] of Object.entries(slots)) {
      if (ref)
        entry[field] = slotId.get(
          `${ref.courseCode}|${ref.type}|${ref.groupNumber}`,
        );
    }
    return entry;
  };

  let templateCount = 0;
  const templateByKey = new Map();
  for (const {
    major,
    semester,
    groupNumber,
    entries,
    templates,
  } of catalogue.groups) {
    const group = await GroupSchedule.findOneAndUpdate(
      { term: term._id, major, semester, groupNumber },
      { $setOnInsert: { entries: entries.map(toEntry), ...by } },
      { upsert: true, returnDocument: "after" },
    );
    for (const {
      templateIdentifier,
      publicationStatus,
      entries: templateEntries,
    } of templates) {
      const template = await ScheduleTemplate.findOneAndUpdate(
        { groupSchedule: group._id, templateIdentifier },
        {
          $setOnInsert: {
            term: term._id,
            entries: templateEntries.map(toEntry),
            publicationStatus,
            ...by,
          },
        },
        { upsert: true, returnDocument: "after" },
      );
      templateByKey.set(
        `${major}|${semester}|${groupNumber}|${templateIdentifier}`,
        template,
      );
      templateCount += 1;
    }
  }

  const student = await User.findOne({ email: ASSIGNED_STUDENT });
  const { major, currentSemester } = student.studentProfile;
  await assignStudentToTemplate(
    coordinator,
    student._id,
    templateByKey.get(`${major}|${currentSemester}|1|T01`)._id,
  );

  console.log(
    `Seeded schedule catalogue: ${catalogue.newCourses.length} new courses, ${catalogue.slots.length} slots, ` +
      `${catalogue.groups.length} group schedules, ${templateCount} templates; ${student.fullName} assigned to ` +
      `${major} semester ${currentSemester}, group 1, template T01.`,
  );
  if (removed.removedTerm || removed.removedTemplates) {
    console.log(
      `Removed leftovers of an older seed: ${removed.removedTerm ? "the 2026/2027 term and its data, " : ""}` +
        `${removed.removedTemplates} pre-group template(s).`,
    );
  }
};

module.exports = seedSchedule;
