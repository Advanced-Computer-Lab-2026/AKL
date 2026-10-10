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
  GroupSchedule,
  Schedule,
  ScheduleTemplate,
  SlotGroup,
  User,
} = require("../models");
const { assignStudentToTemplate } = require("../services/schedule.service");
const { buildCatalogue } = require("./seedCatalogue");
const {
  MOCK_COURSES,
  MOCK_SLOTS,
  MOCK_SLOT_GROUP_DEFAULTS,
  MOCK_TERM,
} = require("./seedData");

/** Normal, active student with no mock schedule: assigned to CS semester 7, group 1, template T01. */
const ASSIGNED_STUDENT = "mariam.abouelnaga@student.guc.edu.eg";

/** The term an earlier version of this seed created. Same start date as the mock term, so "current" was ambiguous. */
const LEGACY_TERM = { academicYear: "2026/2027", season: MOCK_TERM.season };

/**
 * Removes what earlier versions of this seed left behind: their duplicate term (with its offerings,
 * slots, schedules and templates) and templates from before group schedules existed. Both are
 * unusable now, and the old template index would reject new templates.
 */
const removeLegacyData = async () => {
  const legacyTerm = await AcademicTerm.findOne(LEGACY_TERM);
  if (legacyTerm) {
    const inTerm = { term: legacyTerm._id };
    for (const model of [Schedule, ScheduleTemplate, GroupSchedule, SlotGroup, CourseOffering]) {
      await model.deleteMany(inTerm);
    }
    await AcademicTerm.deleteOne({ _id: legacyTerm._id });
  }
  const { deletedCount } = await ScheduleTemplate.deleteMany({ groupSchedule: { $exists: false } });
  // Drops the old (term, major, semester, groupNumber) unique index and builds the current ones.
  await ScheduleTemplate.syncIndexes();
  return { removedTerm: Boolean(legacyTerm), removedTemplates: deletedCount };
};

const findOrCreateCourse = async (data, by) => {
  const course = await Course.findOne({
    code: data.code,
    recommendedSemester: data.recommendedSemester,
    majors: { $all: data.majors, $size: data.majors.length },
  });
  if (!course) return Course.create({ ...data, ...by });
  course.set({ ...data, updatedBy: by.createdBy });
  await course.save();
  await Course.collection.updateOne({ _id: course._id }, { $unset: { creditHours: "" } });
  return course;
};

const seedSchedule = async (coordinator) => {
  const by = { createdBy: coordinator._id };
  const term = await AcademicTerm.findOne({
    academicYear: MOCK_TERM.academicYear,
    season: MOCK_TERM.season,
  });
  if (!term) throw new Error("The mock term does not exist yet; seed the mock term and courses first.");

  const removed = await removeLegacyData();
  const catalogue = buildCatalogue(MOCK_COURSES, MOCK_SLOTS, MOCK_SLOT_GROUP_DEFAULTS);

  const offeringByCode = {};
  const courseByCode = {};
  for (const data of [...MOCK_COURSES, ...catalogue.newCourses]) {
    const course = await findOrCreateCourse(data, by);
    courseByCode[data.code] = course;
    offeringByCode[data.code] = await CourseOffering.findOneAndUpdate(
      { course: course._id, term: term._id },
      { $setOnInsert: { publicationStatus: "PUBLISHED", ...by } },
      { upsert: true, returnDocument: "after" },
    );
  }

  // $setOnInsert keeps an existing slot, and its assignedCount, as it is on a re-seed.
  const slotId = new Map();
  for (const { courseCode, type, groupNumber, maxCapacity, ...when } of catalogue.slots) {
    const slot = await SlotGroup.findOneAndUpdate(
      { offering: offeringByCode[courseCode]._id, type, groupNumber },
      { $setOnInsert: { term: term._id, maxCapacity, ...when } },
      { upsert: true, returnDocument: "after" },
    );
    slotId.set(`${courseCode}|${type}|${groupNumber}`, slot._id);
  }

  const toEntry = ({ courseCode, ...slots }) => {
    const entry = { offering: offeringByCode[courseCode]._id, course: courseByCode[courseCode]._id };
    for (const [field, ref] of Object.entries(slots)) {
      if (ref) entry[field] = slotId.get(`${ref.courseCode}|${ref.type}|${ref.groupNumber}`);
    }
    return entry;
  };

  let templateCount = 0;
  const templateByKey = new Map();
  for (const { major, semester, groupNumber, entries, templates } of catalogue.groups) {
    const group = await GroupSchedule.findOneAndUpdate(
      { term: term._id, major, semester, groupNumber },
      { $setOnInsert: { entries: entries.map(toEntry), ...by } },
      { upsert: true, returnDocument: "after" },
    );
    for (const { templateIdentifier, publicationStatus, entries: templateEntries } of templates) {
      const template = await ScheduleTemplate.findOneAndUpdate(
        { groupSchedule: group._id, templateIdentifier },
        { $setOnInsert: { term: term._id, entries: templateEntries.map(toEntry), publicationStatus, ...by } },
        { upsert: true, returnDocument: "after" },
      );
      templateByKey.set(`${major}|${semester}|${groupNumber}|${templateIdentifier}`, template);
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
