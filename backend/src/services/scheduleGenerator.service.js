/**
 * @file scheduleGenerator.service.js
 * @description Coordinator tool: builds the group schedules and templates of a major / semester cohort
 * automatically, with as few gaps as possible, within the slots' capacity.
 *
 * A group is a set of lecture slots shared by up to the smallest lecture capacity of students; a template
 * is a tutorial / lab pick inside a group, sized by the smallest tutorial / lab capacity. Students are not
 * touched: the cohort size is just a number, and the coordinator publishes the templates and assigns
 * students through the existing flow.
 */

const { CourseOffering, GroupSchedule, ScheduleTemplate, SlotGroup } = require("../models");
const { PublicationStatus, SlotType } = require("../models/enums");
const AppError = require("../utils/AppError");
const { getCurrentTerm } = require("../utils/term");
const { optimize, weekStats, slotsNeeded } = require("../utils/scheduleOptimizer");

const { LECTURE, TUTORIAL, LAB } = SlotType;
const TYPES = {
  [LECTURE]: { hours: "lectureHours", fields: ["lectureSlot", "lectureSlot2"] },
  [TUTORIAL]: { hours: "tutorialHours", fields: ["tutorialSlot", "tutorialSlot2"] },
  [LAB]: { hours: "labHours", fields: ["labSlot", "labSlot2"] },
};
/** templateIdentifier is 1-999 (schedule.validator.js). */
const MAX_TEMPLATES_PER_GROUP = 999;

const capacityError = (message, minimum) =>
  new AppError(message, 409, "INSUFFICIENT_CAPACITY", minimum ? { minimum } : undefined);

/**
 * Plans groups (lecture weeks) and, unless `withTemplates` is false, their templates (tutorial / lab weeks)
 * for `cohortSize` students. Pure: works on the given slots only.
 *
 * Seats are tracked here ("planned"), not in the database: each template takes as many seats as it has
 * students, so later templates are pushed to other slots once the best ones are full.
 *
 * ponytail: greedy, so the first templates get the tightest weeks and the last ones the leftovers.
 *
 * @param {{ offering: any, course: any, code: string, slots: Object<string, Object[]> }[]} courses
 *   Each course's hours and its slots per type, with `remaining` = the seats this cohort may use.
 * @param {number} cohortSize
 * @param {Object} [options]
 * @param {number} [options.templatesPerGroup] - Split every group's students over this many templates (fewer
 *   if the seats allow it, more if they don't: the caller checks).
 * @param {{ groupNumber: number, courses: Object[], lectureSlots: Object[] }[]} [options.existingGroups]
 *   Plan templates for these saved groups, in order, instead of planning new groups.
 * @param {number} [options.groupCount] - Split the cohort evenly over this many new groups (more if the halls
 *   don't allow it: the caller checks). Ignored for existing groups.
 * @param {boolean} [options.withTemplates] - false plans groups only.
 * @returns {{ groups: Object[], templateCount: number, mostTemplatesInAGroup: number }}
 * @throws {AppError} 409 INSUFFICIENT_CAPACITY when the slots cannot seat the cohort or never fit a week.
 */
const planCohort = (
  courses,
  cohortSize,
  { templatesPerGroup = Infinity, groupCount = Infinity, existingGroups = null, withTemplates = true } = {},
) => {
  const maxGroupSize = groupCount === Infinity ? Infinity : Math.ceil(cohortSize / groupCount);
  const seats = new Map(
    courses.flatMap((c) => Object.values(c.slots).flat()).map((slot) => [String(slot.id), slot.remaining]),
  );
  const left = (slot) => seats.get(String(slot.id));
  const take = (slots, count) => slots.forEach((slot) => seats.set(String(slot.id), left(slot) - count));

  /**
   * One item per course and type, offering only slots with at least `minSeats` free. Slots at the same
   * day and time are interchangeable for the week's shape, so only the roomiest of them is offered.
   */
  const itemsOf = (list, types, minSeats) =>
    types.flatMap((type) =>
      list
        .filter((c) => slotsNeeded(c[TYPES[type].hours]) > 0)
        .map((c) => {
          const byTime = new Map();
          for (const slot of c.slots[type] ?? []) {
            const key = `${slot.day}|${slot.startTime}`;
            if (left(slot) >= minSeats && left(slot) > (byTime.has(key) ? left(byTime.get(key)) : 0)) byTime.set(key, slot);
          }
          return { course: c, type, need: slotsNeeded(c[TYPES[type].hours]), candidates: [...byTime.values()] };
        }),
    );
  /**
   * The best week at the largest seat requirement that still has one: full-size templates are tried first
   * (up to `wanted` seats), and only when no clash-free week has that many free seats does it settle for fewer.
   */
  const pickWeek = (list, types, fixed, wanted) => {
    const step = Math.max(1, Math.ceil(wanted / 6));
    for (let minSeats = wanted; minSeats >= 1; minSeats = minSeats === 1 ? 0 : Math.max(1, minSeats - step)) {
      const items = itemsOf(list, types, minSeats);
      const picks = optimize(items, fixed);
      if (picks) return { items, picks };
    }
    return null;
  };
  /** The seats a template could hope for: the roomiest slot of the course whose roomiest slot is the smallest. */
  const roomiest = (list, ...types) => {
    const best = types.flatMap((type) =>
      list
        .filter((c) => slotsNeeded(c[TYPES[type].hours]) > 0 && (c.slots[type] ?? []).length > 0)
        .map((c) => Math.max(...c.slots[type].map(left))),
    );
    return Math.max(1, Math.min(...best));
  };
  const noWeek = (what) =>
    capacityError(`The slots cannot seat ${cohortSize} students: no clash-free ${what} with free seats is left.`);

  const groups = [];
  let studentsLeft = cohortSize;
  while (studentsLeft > 0 && (!existingGroups || groups.length < existingGroups.length)) {
    let group;
    if (existingGroups) {
      const saved = existingGroups[groups.length];
      group = { groupNumber: saved.groupNumber, courses: saved.courses, lectureSlots: saved.lectureSlots };
    } else {
      const lectureWeek = pickWeek(courses, [LECTURE], [], Math.min(studentsLeft, maxGroupSize, roomiest(courses, LECTURE)));
      if (!lectureWeek) throw noWeek("lecture week");
      group = {
        groupNumber: groups.length + 1,
        courses,
        lectureItems: lectureWeek.items,
        lecturePicks: lectureWeek.picks,
        lectureSlots: lectureWeek.picks.flat(),
      };
    }
    group.size = Math.min(studentsLeft, existingGroups ? Infinity : maxGroupSize, ...group.lectureSlots.map(left));
    take(group.lectureSlots, group.size);

    // An even split of the group over the requested number of templates.
    const maxTemplateSize = templatesPerGroup === Infinity ? Infinity : Math.ceil(group.size / templatesPerGroup);
    group.templates = [];
    let groupLeft = withTemplates ? group.size : 0;
    while (groupLeft > 0) {
      if (group.templates.length === MAX_TEMPLATES_PER_GROUP) throw capacityError("A group would need more than 999 templates.");
      const target = Math.min(groupLeft, maxTemplateSize, roomiest(group.courses, TUTORIAL, LAB));
      const week = pickWeek(group.courses, [TUTORIAL, LAB], group.lectureSlots, target);
      if (!week) throw noWeek("tutorial and lab week");
      const slots = week.picks.flat();
      const size = Math.min(groupLeft, maxTemplateSize, ...slots.map(left));
      take(slots, size);
      groupLeft -= size;
      group.templates.push({
        templateIdentifier: String(group.templates.length + 1),
        size,
        items: week.items,
        picks: week.picks,
        slots,
      });
    }

    groups.push(group);
    studentsLeft -= group.size;
  }
  return {
    groups,
    templateCount: groups.reduce((n, g) => n + g.templates.length, 0),
    mostTemplatesInAGroup: Math.max(0, ...groups.map((g) => g.templates.length)),
  };
};

/** Entry fields (offering, course and slot ids) for a list of picked items. */
const entriesOf = (courses, picked) =>
  courses.map((c) => {
    const entry = { offering: c.offering, course: c.course };
    for (const { course, type, picks } of picked) {
      if (course !== c) continue;
      picks.forEach((slot, i) => {
        entry[TYPES[type].fields[i]] = slot.id;
      });
    }
    return entry;
  });

const asPicked = (items, picks) => items.map((item, i) => ({ ...item, picks: picks[i] }));

/**
 * The current term's published offerings of the major and semester, with the seats each slot can give this
 * cohort. A course shared by several majors shares its seats, so each major may use an equal part.
 */
const loadCourses = async (major, semester) => {
  const term = await getCurrentTerm();
  const offerings = await CourseOffering.find({ term: term._id, publicationStatus: PublicationStatus.PUBLISHED })
    .populate("course")
    .lean();
  const wanted = offerings.filter(
    ({ course }) =>
      course &&
      course.isAvailable !== false &&
      course.majors.includes(major) &&
      course.recommendedSemester === semester &&
      course.offeringSeasons.includes(term.season),
  );
  if (wanted.length === 0) {
    throw new AppError(`No published ${major} semester ${semester} offerings in the current term.`, 404, "NO_OFFERINGS");
  }
  const slots = await SlotGroup.find({ offering: { $in: wanted.map((o) => o._id) } })
    .sort({ type: 1, groupNumber: 1 })
    .lean();

  const courses = wanted
    .map((o) => ({
      offering: o._id,
      course: o.course._id,
      code: o.course.code,
      lectureHours: o.course.lectureHours,
      tutorialHours: o.course.tutorialHours,
      labHours: o.course.labHours,
      slots: Object.fromEntries(
        Object.keys(TYPES).map((type) => [
          type,
          slots
            .filter((s) => String(s.offering) === String(o._id) && s.type === type)
            .map((s) => ({
              id: s._id,
              type,
              groupNumber: s.groupNumber,
              day: s.day,
              startTime: s.startTime,
              endTime: s.endTime,
              room: s.room,
              // ponytail: an equal split between majors, not a real reservation.
              remaining: Math.floor(Math.max(0, s.maxCapacity - (s.assignedCount ?? 0)) / o.course.majors.length),
            })),
        ]),
      ),
    }))
    .sort((a, b) => a.code.localeCompare(b.code));
  return { term, courses };
};

const describe = (week) =>
  week.map(({ course, type, picks }) => ({
    courseCode: course.code,
    type,
    slots: picks.map(({ groupNumber, day, startTime, endTime, room }) => ({ groupNumber, day, startTime, endTime, room })),
  }));

/**
 * The saved groups of the major and semester as planCohort wants them: their courses and lecture slots.
 *
 * @throws {AppError} 404 NO_GROUPS when there are none.
 */
const loadGroups = async (term, courses, { major, semester }) => {
  const saved = await GroupSchedule.find({ term: term._id, major, semester }).sort({ groupNumber: 1 }).lean();
  if (saved.length === 0) {
    throw new AppError(
      `${major} semester ${semester} has no group schedules in the current term; generate the group schedules first.`,
      404,
      "NO_GROUPS",
    );
  }
  const lectureSlotById = new Map(courses.flatMap((c) => c.slots[LECTURE] ?? []).map((slot) => [String(slot.id), slot]));
  return saved.map((group) => ({
    id: group._id,
    groupNumber: group.groupNumber,
    entries: group.entries,
    courses: courses.filter((c) => group.entries.some((e) => String(e.offering) === String(c.offering))),
    lectureSlots: group.entries
      .flatMap((e) => [e.lectureSlot, e.lectureSlot2])
      .filter(Boolean)
      .map((id) => lectureSlotById.get(String(id)))
      .filter(Boolean),
  }));
};

/**
 * Plans templates for the saved groups with the fewest templates per group the slots allow (the minimum), or
 * with the requested number of templates per group, which can't be below that minimum.
 */
const fitTemplates = (planWith, templatesPerGroup) => {
  let minimum = planWith(Infinity).mostTemplatesInAGroup;
  // Splitting a group evenly can need a template more than the seats alone do, so check the minimum itself.
  let plan = planWith(minimum);
  while (plan.mostTemplatesInAGroup > minimum && minimum < MAX_TEMPLATES_PER_GROUP) {
    minimum += 1;
    plan = planWith(minimum);
  }
  if (templatesPerGroup === undefined || templatesPerGroup === minimum) return { plan, minimum };
  if (templatesPerGroup < minimum) {
    throw capacityError(
      `With these slots every group needs at least ${minimum} templates; ${templatesPerGroup} is too few.`,
      minimum,
    );
  }
  // An even split can fragment the seats into more templates than asked for; then the closest split that fits is used.
  for (let split = templatesPerGroup; split > minimum; split -= 1) {
    const candidate = planWith(split);
    if (candidate.mostTemplatesInAGroup <= templatesPerGroup) return { plan: candidate, minimum };
  }
  return { plan, minimum };
};

const buildTemplatePlan = async ({ major, semester, cohortSize, templatesPerGroup }) => {
  const { term, courses } = await loadCourses(major, semester);
  const existingGroups = await loadGroups(term, courses, { major, semester });
  const { plan, minimum } = fitTemplates(
    (split) => planCohort(courses, cohortSize, { existingGroups, templatesPerGroup: split }),
    templatesPerGroup,
  );
  return { term, courses, existingGroups, plan, minimumTemplatesPerGroup: minimum };
};

const summarize = ({ term, plan, minimumTemplatesPerGroup, minimumGroups }, input) => ({
  term: { id: term._id, academicYear: term.academicYear, season: term.season },
  major: input.major,
  semester: input.semester,
  cohortSize: input.cohortSize,
  ...(minimumTemplatesPerGroup === undefined ? {} : { minimumTemplatesPerGroup }),
  ...(minimumGroups === undefined ? {} : { minimumGroups }),
  templateCount: plan.templateCount,
  groups: plan.groups.map((g) => ({
    groupNumber: g.groupNumber,
    students: g.size,
    lectures: g.lectureItems ? describe(asPicked(g.lectureItems, g.lecturePicks)) : [],
    templates: g.templates.map((t) => ({
      templateIdentifier: t.templateIdentifier,
      students: t.size,
      ...weekStats([...g.lectureSlots, ...t.slots]),
      sessions: describe(asPicked(t.items, t.picks)),
    })),
  })),
});

/**
 * Plans the group schedules with the fewest groups the lecture halls allow (the minimum), or with the
 * requested number of groups, which can't be below that minimum.
 */
const buildGroupPlan = async ({ major, semester, cohortSize, groupCount }) => {
  const { term, courses } = await loadCourses(major, semester);
  const planWith = (count) => planCohort(courses, cohortSize, { groupCount: count, withTemplates: false });

  let minimum = planWith(Infinity).groups.length;
  // Splitting evenly can need a group more than the seats alone do, so check the minimum itself.
  let plan = planWith(minimum);
  while (plan.groups.length > minimum && minimum < cohortSize) {
    minimum += 1;
    plan = planWith(minimum);
  }
  const built = (chosen) => ({ term, courses, plan: chosen, minimumGroups: minimum });
  if (groupCount === undefined || groupCount === minimum) return built(plan);
  if (groupCount < minimum) {
    throw capacityError(
      `The lecture halls need at least ${minimum} groups for ${cohortSize} students; ${groupCount} is too few.`,
      minimum,
    );
  }
  if (groupCount > cohortSize) {
    throw new AppError(`${groupCount} groups is more than the ${cohortSize} students.`, 400, "TOO_MANY_GROUPS");
  }
  for (let split = groupCount; split > minimum; split -= 1) {
    const candidate = planWith(split);
    if (candidate.groups.length <= groupCount) return built(candidate);
  }
  return built(plan);
};

/** The fewest groups the lecture halls allow, without saving anything. */
const previewGroups = async (input) => summarize(await buildGroupPlan(input), input);

/**
 * Creates the group schedules (lectures only) of a major and semester cohort in the current term.
 *
 * @throws {AppError} 409 GROUP_EXISTS when the major / semester already has group schedules, 409
 *   INSUFFICIENT_CAPACITY when the lecture halls can't seat the cohort.
 */
const generateGroups = async (user, input) => {
  const { major, semester } = input;
  const built = await buildGroupPlan(input);
  const { term, courses, plan } = built;
  if (await GroupSchedule.exists({ term: term._id, major, semester })) {
    throw new AppError(
      `${major} semester ${semester} already has group schedules in the current term; delete them first.`,
      409,
      "GROUP_EXISTS",
    );
  }
  const created = [];
  try {
    for (const g of plan.groups) {
      const group = await GroupSchedule.create({
        term: term._id,
        major,
        semester,
        groupNumber: g.groupNumber,
        entries: entriesOf(courses, asPicked(g.lectureItems, g.lecturePicks)),
        createdBy: user._id,
      });
      created.push(group._id);
    }
  } catch (err) {
    // Not transactional (like the other schedule writes), so a half-built set is removed again.
    await GroupSchedule.deleteMany({ _id: { $in: created } });
    throw err;
  }
  return summarize(built, input);
};

/**
 * Demo mode: plans the groups and their templates together for a cohort, from the real slots, without saving
 * anything and without needing saved groups. The browser keeps the result; the database never sees it.
 */
const previewDemo = async (input) => {
  const { term, courses, plan: groupPlan, minimumGroups } = await buildGroupPlan(input);
  const groupCount = groupPlan.groups.length;
  const { plan, minimum } = fitTemplates(
    (split) => planCohort(courses, input.cohortSize, { groupCount, templatesPerGroup: split }),
    input.templatesPerGroup,
  );
  return summarize({ term, plan, minimumGroups, minimumTemplatesPerGroup: minimum }, input);
};

/** The fewest templates per group (and the plan) for the saved groups, without saving anything. */
const previewTemplates = async (input) => summarize(await buildTemplatePlan(input), input);

/**
 * Creates UNPUBLISHED templates (tutorials and labs) for the saved group schedules of a major and semester.
 * The groups are filled in order up to their lecture capacity, `cohortSize` students in all.
 *
 * @throws {AppError} 404 NO_GROUPS, 409 TEMPLATES_EXIST when a group already has templates, 409
 *   INSUFFICIENT_CAPACITY when the tutorial / lab seats don't fit.
 */
const generateTemplates = async (user, input) => {
  const built = await buildTemplatePlan(input);
  const { term, existingGroups, plan } = built;
  if (await ScheduleTemplate.exists({ groupSchedule: { $in: existingGroups.map((g) => g.id) } })) {
    throw new AppError(
      `${input.major} semester ${input.semester} already has templates; delete them first.`,
      409,
      "TEMPLATES_EXIST",
    );
  }

  const groupById = new Map(existingGroups.map((g) => [g.groupNumber, g]));
  const created = [];
  try {
    for (const g of plan.groups) {
      const saved = groupById.get(g.groupNumber);
      for (const t of g.templates) {
        const picked = asPicked(t.items, t.picks);
        const template = await ScheduleTemplate.create({
          term: term._id,
          groupSchedule: saved.id,
          templateIdentifier: t.templateIdentifier,
          publicationStatus: PublicationStatus.UNPUBLISHED,
          // The group's own entries (its lectures), with the tutorial and lab picks added.
          entries: saved.entries.map((e) => ({
            ...e,
            ...entriesOf(g.courses, picked).find((entry) => String(entry.offering) === String(e.offering)),
            lectureSlot: e.lectureSlot,
            lectureSlot2: e.lectureSlot2,
          })),
          createdBy: user._id,
        });
        created.push(template._id);
      }
    }
  } catch (err) {
    await ScheduleTemplate.deleteMany({ _id: { $in: created } });
    throw err;
  }
  return summarize(built, input);
};

module.exports = {
  TYPES,
  planCohort,
  previewGroups,
  generateGroups,
  previewTemplates,
  generateTemplates,
  previewDemo,
};
