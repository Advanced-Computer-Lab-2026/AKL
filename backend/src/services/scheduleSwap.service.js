/** Read-only previews of eligible tutorial assignments. Confirmations live in scheduleSwapRequest.service. */

const { Schedule, ScheduleTemplate, GroupSchedule } = require("../models");
const { PublicationStatus, ScheduleType, StudentType } = require("../models/enums");
const AppError = require("../utils/AppError");
const { parseTutorial, tutorialNumberOf, tutorialGroupNumberOf } = require("./tutorialSwapState.service");
const { getCurrentTerm } = require("../utils/term");
const { loadEntryLookups, buildEntriesView } = require("./schedule.service");

const forbidden = () =>
  new AppError("Only normal students can switch tutorials.", 403, "FORBIDDEN");

const noSchedule = () =>
  new AppError("No schedule is available for this student yet.", 404, "SCHEDULE_NOT_FOUND");

/** Each course once, as ObjectIds, in the order they first appear. */
const distinctCourseIds = (entries) => {
  const seen = new Map();
  for (const entry of entries) {
    if (entry.course && !seen.has(String(entry.course))) seen.set(String(entry.course), entry.course);
  }
  return [...seen.values()];
};

/** Group number first, then the tutorial ("T2" before "T10"). */
const byGroupThenTutorial = (a, b) =>
  a.groupNumber - b.groupNumber ||
  a.tutorial.localeCompare(b.tutorial, undefined, { numeric: true });

/**
 * @param {{ _id: any, studentProfile: { studentType: string, major: string, currentSemester: number } }} student
 *   The authenticated student (req.user), so type, major and semester come from the database.
 * @returns {Promise<{ term: Object, current: Object, options: Object[] }>}
 * @throws {AppError} 403 for an advising student; 404 NO_ACTIVE_TERM or SCHEDULE_NOT_FOUND.
 */
const getSwapOptions = async (student) => {
  const profile = student.studentProfile;
  if (profile?.studentType !== StudentType.NORMAL) throw forbidden();

  const term = await getCurrentTerm();
  const schedule = await Schedule.findOne({
    student: student._id,
    term: term._id,
    scheduleType: ScheduleType.STANDARD,
  })
    .select("template groupNumber tutorialNumber tutorialGroupNumber entries")
    .lean();
  if (!schedule) throw noSchedule();

  const ownTemplate = schedule.template
    ? await ScheduleTemplate.findById(schedule.template).select("templateIdentifier").lean()
    : null;
  const current = {
    templateId: schedule.template ? String(schedule.template) : null,
    groupNumber: tutorialGroupNumberOf(schedule) ?? null,
    tutorial: schedule.tutorialNumber != null ? String(schedule.tutorialNumber) : ownTemplate?.templateIdentifier ?? null,
  };
  const termSummary = { academicYear: term.academicYear, season: term.season };

  const courseIds = distinctCourseIds(schedule.entries ?? []);
  if (courseIds.length === 0) return { term: termSummary, current, options: [] };

  // The study groups of the student's major and semester this term.
  const groups = await GroupSchedule.find({
    term: term._id,
    major: profile.major,
    semester: profile.currentSemester,
  })
    .select("groupNumber")
    .lean();
  if (groups.length === 0) return { term: termSummary, current, options: [] };
  const groupNumberById = new Map(groups.map((g) => [String(g._id), g.groupNumber]));

  const templates = await ScheduleTemplate.find({
    term: term._id,
    publicationStatus: PublicationStatus.PUBLISHED,
    groupSchedule: { $in: groups.map((g) => g._id) },
    // Never the student's own schedule; other tutorials of their group are fine.
    // $all narrows through the multikey index; $setEquals makes it exact
    // (no extra and no missing course, duplicates ignored).
    "entries.course": { $all: courseIds },
    $expr: { $setEquals: ["$entries.course", courseIds] },
  })
    .select("groupSchedule templateIdentifier entries")
    .lean();
  if (templates.length === 0) return { term: termSummary, current, options: [] };

  const lookups = await loadEntryLookups([schedule.entries, ...templates.map((t) => t.entries)]);
  const ownTutorial = await tutorialNumberOf(schedule);
  const context = await require("./scheduleSwapRequest.service").context(student);
  const options = templates
    .filter((template) => {
      const number = parseTutorial(template.templateIdentifier), groupNumber = groupNumberById.get(String(template.groupSchedule));
      return !(number === ownTutorial && groupNumber === tutorialGroupNumberOf(schedule)) && context.eligibleTutorialGroups.some((group) => group.groupNumber === groupNumber && group.tutorials.includes(number));
    })
    .map((template) => ({
      templateId: String(template._id),
      groupNumber: groupNumberById.get(String(template.groupSchedule)),
      tutorial: template.templateIdentifier,
      ...buildEntriesView(schedule.entries.map((entry) => {
        const donor = template.entries.find((other) => String(other.course) === String(entry.course));
        return { ...entry, tutorialSlot: donor?.tutorialSlot, tutorialSlot2: donor?.tutorialSlot2 };
      }), lookups),
    }))
    .sort(byGroupThenTutorial);

  return { term: termSummary, current, options };
};

module.exports = { getSwapOptions };
