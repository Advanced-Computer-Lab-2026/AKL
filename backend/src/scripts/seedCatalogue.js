/**
 * @file seedCatalogue.js
 * @description Dev catalogue for the schedule features: slots for every seeded course (as many per type as its
 * lecture / tutorial / lab hours call for), and group schedules with their templates. Pure data, no database.
 *
 * Slots are spread over a grid of Saturday-Thursday days and five 90-minute periods (each type starts in a different period,
 * then spills over); each group and template then picks clash-free slots, offset so templates differ.
 */

const { Major, SlotType } = require("../models/enums");
const { slotsNeeded } = require("../utils/scheduleOptimizer");

const DAYS = ["SATURDAY", "SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY"];
const PERIODS = [
  ["08:15", "09:45"],
  ["10:00", "11:30"],
  ["11:45", "13:15"],
  ["13:45", "15:15"],
  ["15:45", "17:15"],
];

const GROUPS_PER_SEMESTER = 2;
const TEMPLATES_PER_GROUP = 4;
const LECTURE_GROUPS = 3;
const TUTORIAL_GROUPS = 4;
const LAB_GROUPS = 4;
/** Tutorial 4 of every group stays unpublished so both states are on screen. */
const PUBLISHED_TEMPLATES = 3;

const range = (count, make) => Array.from({ length: count }, (_, i) => make(i + 1));
const pad = (n) => String(n).padStart(2, "0");

const ROOMS = {
  [SlotType.LECTURE]: range(30, (n) => `H${n}`),
  [SlotType.TUTORIAL]: [3, 5, 7].flatMap((block) => range(14, (n) => `C${block}.${200 + n}`)),
  [SlotType.LAB]: [
    "Electronics Lab",
    "Physics Lab 1",
    "Physics Lab 2",
    "Chemistry Lab",
    "Networks Lab",
    "Embedded Systems Lab",
    "Graphics Lab",
    ...range(23, (n) => `C7.${pad(n)}`),
  ],
};

const CAPACITY = {
  [SlotType.LECTURE]: 250,
  [SlotType.TUTORIAL]: 25,
  [SlotType.LAB]: 20,
};

const { LECTURE: L, TUTORIAL: T, LAB: B } = SlotType;
const MAJORS = [Major.CS, Major.DMET];

/** Each type's course-hours field, entry field, alternatives (group numbers) and the periods its slots spread over. */
const TYPES = [
  { type: L, hoursKey: "lectureHours", field: "lectureSlot", groups: LECTURE_GROUPS, periods: [0, 1, 2, 3, 4] },
  { type: T, hoursKey: "tutorialHours", field: "tutorialSlot", groups: TUTORIAL_GROUPS, periods: [1, 2, 3, 4, 0] },
  { type: B, hoursKey: "labHours", field: "labSlot", groups: LAB_GROUPS, periods: [2, 3, 4, 0, 1] },
];

/** The first `count` positive numbers that are not in `taken`. */
const freeNumbers = (count, taken) => {
  const out = [];
  for (let n = 1; out.length < count; n += 1) if (!taken.includes(n)) out.push(n);
  return out;
};

const toMinutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const overlaps = (a, b) =>
  a.day === b.day && toMinutes(a.startTime) < toMinutes(b.endTime) && toMinutes(b.startTime) < toMinutes(a.endTime);

/**
 * Picks `needs[i]` distinct slots for every course so that no two picked slots (or `fixed` ones)
 * overlap, trying each course's alternatives from `offset` on, so different offsets give different
 * weeks. Small depth-first search; returns one array of slots per course, or null.
 */
const pickClashFree = (options, needs, fixed, offset) => {
  const chosen = [];
  const search = (course) => {
    if (course === options.length) return true;
    const alternatives = options[course].map((_, i) => options[course][(i + offset) % options[course].length]);
    const pick = (from, left) => {
      if (left === 0) return search(course + 1);
      for (let i = from; i < alternatives.length; i += 1) {
        const slot = alternatives[i];
        if ([...fixed, ...chosen].some((other) => overlaps(slot, other))) continue;
        chosen.push(slot);
        if (pick(i + 1, left - 1)) return true;
        chosen.pop();
      }
      return false;
    };
    return pick(0, needs[course]);
  };
  if (!search(0)) return null;
  let at = 0;
  return needs.map((n) => {
    const part = chosen.slice(at, at + n);
    at += n;
    return part;
  });
};

/**
 * Builds the whole dev catalogue from the mock curriculum: every course gets, per slot type, as many
 * slots as its weekly hours call for (see slotsNeeded) in several alternatives, and every semester /
 * major gets group schedules and templates whose picks never overlap.
 *
 * @param {Object[]} mockCourses - Every seeded course (seedData MOCK_COURSES).
 * @param {Object<string, Object>} mockSlots - Existing mock slots by course code (seedData MOCK_SLOTS).
 * @param {Object<string, { groupNumber: number }>} mockSlotDefaults - Group number per slot type of those slots.
 * @returns {{ courseCodes: string[], slots: Object[], groups: Object[] }}
 *   `groups[].entries` / `templates[].entries` reference slots by `{ courseCode, type, groupNumber }`.
 * @throws {Error} when a room pool runs out or a week cannot be built without a clash.
 */
const buildCatalogue = (mockCourses, mockSlots, mockSlotDefaults) => {
  const usedRooms = new Set();
  const allocate = (type, day, period) => {
    const room = ROOMS[type].find((r) => !usedRooms.has(`${day}|${period}|${r}`));
    if (!room) throw new Error(`No free ${type.toLowerCase()} room on ${DAYS[day]} period ${period}.`);
    usedRooms.add(`${day}|${period}|${room}`);
    return room;
  };

  const slots = [];
  const slotsOf = {}; // course code -> slot type -> slots
  const semesters = [...new Set(mockCourses.map((c) => c.recommendedSemester))].sort((a, b) => a - b);
  for (const semester of semesters) {
    // Semesters start at different cells so the rooms are not all booked at once.
    const next = { [L]: (semester - 1) * 5, [T]: (semester - 1) * 5, [B]: (semester - 1) * 5 };
    for (const course of mockCourses.filter((c) => c.recommendedSemester === semester)) {
      slotsOf[course.code] = {};
      for (const { type, hoursKey, groups, periods } of TYPES) {
        if (slotsNeeded(course[hoursKey]) === 0) continue;
        // A mock slot of this type already holds one group number.
        const taken = mockSlots[course.code]?.[type] ? [mockSlotDefaults[type].groupNumber] : [];
        slotsOf[course.code][type] = freeNumbers(groups, taken).map((groupNumber) => {
          const index = next[type]++;
          const day = index % DAYS.length;
          const period = periods[Math.floor(index / DAYS.length) % periods.length];
          const [startTime, endTime] = PERIODS[period];
          const slot = {
            courseCode: course.code,
            type,
            groupNumber,
            day: DAYS[day],
            startTime,
            endTime,
            room: allocate(type, day, period),
            maxCapacity: CAPACITY[type],
          };
          slots.push(slot);
          return slot;
        });
      }
    }
  }

  const ref = ({ courseCode, type, groupNumber }) => ({ courseCode, type, groupNumber });
  const [lectureType, tutorialType, labType] = TYPES;
  const groups = [];
  for (const semester of semesters) {
    for (const major of MAJORS) {
      const courses = mockCourses.filter((c) => c.recommendedSemester === semester && c.majors.includes(major));
      if (courses.length === 0) continue;

      /** Clash-free picks of a type, or null when this offset leaves no way out. */
      const tryPick = ({ type, hoursKey }, fixed, offset) => {
        const options = courses.map((c) => slotsOf[c.code][type] ?? []);
        const needs = courses.map((c) => (slotsOf[c.code][type] ? slotsNeeded(c[hoursKey]) : 0));
        return pickClashFree(options, needs, fixed, offset);
      };
      const pickFor = (typeInfo, fixed, offset) => {
        const picked = tryPick(typeInfo, fixed, offset);
        if (!picked) throw new Error(`No clash-free ${typeInfo.type.toLowerCase()} picks for ${major} semester ${semester}.`);
        return picked;
      };
      /** Tutorials and labs together: another tutorial offset when the first leaves no room for the labs. */
      const pickTutorialsAndLabs = (lectureSlots, offset) => {
        for (let k = 0; k < TUTORIAL_GROUPS; k += 1) {
          const tutorials = tryPick(tutorialType, lectureSlots, offset + k);
          const labs = tutorials && tryPick(labType, [...lectureSlots, ...tutorials.flat()], offset + k);
          if (labs) return { tutorials, labs };
        }
        throw new Error(`No clash-free tutorial and lab picks for ${major} semester ${semester}.`);
      };
      const withSlots = (entries, { field }, picked) =>
        entries.map((entry, i) => ({
          ...entry,
          [field]: picked[i][0] ? ref(picked[i][0]) : null,
          [`${field}2`]: picked[i][1] ? ref(picked[i][1]) : null,
        }));

      for (let g = 0; g < GROUPS_PER_SEMESTER; g += 1) {
        // Another lecture offset when this one leaves a template no clash-free tutorials / labs.
        const group = range(LECTURE_GROUPS, (k) => k - 1).reduce((found, k) => {
          if (found) return found;
          try {
            const lectures = pickFor(lectureType, [], g + k);
            const entries = withSlots(
              courses.map((c) => ({ courseCode: c.code })),
              lectureType,
              lectures,
            );
            return {
              entries,
              templates: range(TEMPLATES_PER_GROUP, (t) => {
                const { tutorials, labs } = pickTutorialsAndLabs(lectures.flat(), t - 1);
                return {
                  templateIdentifier: String(t),
                  publicationStatus: t <= PUBLISHED_TEMPLATES ? "PUBLISHED" : "UNPUBLISHED",
                  entries: withSlots(withSlots(entries, tutorialType, tutorials), labType, labs),
                };
              }),
            };
          } catch {
            return null;
          }
        }, null);
        if (!group) throw new Error(`No clash-free week for ${major} semester ${semester}, group ${g + 1}.`);
        groups.push({ major, semester, groupNumber: g + 1, ...group });
      }
    }
  }

  return { courseCodes: mockCourses.map((c) => c.code), slots, groups };
};

/**
 * Slots for a cohort: per course and type, enough slots to give `cohortSize` students (per major sharing the
 * course) `slotsNeeded` seats each. A running index per semester and type spreads them over the day / period grid,
 * each type starting in another period. Pure, for the Winter 2027 seed.
 *
 * @param {Object[]} courses - `{ key, recommendedSemester, majors, lectureHours, tutorialHours, labHours }`.
 * @param {number} cohortSize
 * @param {(courseKey: any, type: string, groupNumber: number) => boolean} [skip] - Slots that already exist.
 * @returns {{ key: any, type: string, groupNumber: number, day: string, startTime: string, endTime: string, room: string, maxCapacity: number }[]}
 */
const layoutCohortSlots = (courses, cohortSize, skip = () => false) => {
  const roomsInUse = new Map();
  const next = {};
  const slots = [];
  for (const course of [...courses].sort((a, b) => a.recommendedSemester - b.recommendedSemester)) {
    for (const { type, hoursKey, periods } of TYPES) {
      const need = slotsNeeded(course[hoursKey]);
      if (need === 0) continue;
      const count = Math.ceil((need * cohortSize * course.majors.length) / CAPACITY[type]);
      const counter = `${course.recommendedSemester}|${type}`;
      next[counter] ??= (course.recommendedSemester - 1) * 5;
      for (let groupNumber = 1; groupNumber <= count; groupNumber += 1) {
        const index = next[counter]++;
        if (skip(course.key, type, groupNumber)) continue;
        const day = index % DAYS.length;
        const period = periods[Math.floor(index / DAYS.length) % periods.length];
        const cell = `${type}|${day}|${period}`;
        const roomNumber = (roomsInUse.get(cell) ?? 0) + 1;
        roomsInUse.set(cell, roomNumber);
        const [startTime, endTime] = PERIODS[period];
        slots.push({
          key: course.key,
          type,
          groupNumber,
          day: DAYS[day],
          startTime,
          endTime,
          room: `${type[0]}${day + 1}.${period + 1}-${roomNumber}`,
          maxCapacity: CAPACITY[type],
        });
      }
    }
  }
  return slots;
};

module.exports = { buildCatalogue, layoutCohortSlots, CAPACITY, DAYS, PERIODS, TYPES, slotsNeeded };
