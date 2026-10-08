/**
 * @file seedCatalogue.js
 * @description Dev catalogue for the schedule features: courses for every semester, many lecture /
 * tutorial / lab slots with rooms, and group schedules with their templates. Pure data, no database.
 *
 * Slots are laid out on a grid of Saturday-Thursday days and five 90-minute periods. Lectures use
 * periods 0-1, tutorials 2-3 and labs 4, and the courses of a semester sit on different days within
 * a slot type. So a group's lectures, and any template that takes the same tutorial / lab number for
 * every course, can never clash, while mixing numbers can (which exercises the clash check).
 */

const { Major, SlotType, CourseType, Season } = require("../models/enums");

const DAYS = ["SATURDAY", "SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY"];
const PERIODS = [
  ["08:15", "09:45"],
  ["10:00", "11:30"],
  ["11:45", "13:15"],
  ["13:30", "15:00"],
  ["15:15", "16:45"],
];

const GROUPS_PER_SEMESTER = 2;
const TEMPLATES_PER_GROUP = 4;
const LECTURE_GROUPS = 2;
const TUTORIAL_GROUPS = 4;
const LAB_GROUPS = 3;
/** Template T04 of every group stays unpublished so both states are on screen. */
const PUBLISHED_TEMPLATES = 3;
const MAX_COURSES_PER_SEMESTER = DAYS.length;

const range = (count, make) => Array.from({ length: count }, (_, i) => make(i + 1));
const pad = (n) => String(n).padStart(2, "0");

const ROOMS = {
  [SlotType.LECTURE]: range(14, (n) => `H${n}`),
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
const BOTH = [Major.CS, Major.DMET];

/** Courses added on top of the mock semester 3 and 5 courses. `types` are the slot types a course has. */
const NEW_COURSES = [
  { code: "MATH 101", name: "Mathematics I", creditHours: 6, semester: 1, majors: BOTH, types: [L, T] },
  { code: "PHYS 101", name: "Physics I", creditHours: 6, semester: 1, majors: BOTH, types: [L, T, B] },
  { code: "CHEM 101", name: "Chemistry", creditHours: 4, semester: 1, majors: BOTH, types: [L, T, B] },
  { code: "CSEN 101", name: "Introduction to Computer Science", creditHours: 6, semester: 1, majors: BOTH, types: [L, T, B] },
  { code: "ENGD 101", name: "Engineering Drawing", creditHours: 4, semester: 1, majors: BOTH, types: [L, B] },
  { code: "HUMA 101", name: "Academic Writing", creditHours: 2, semester: 1, majors: BOTH, types: [L, T], courseType: CourseType.HUMA },

  { code: "MATH 201", name: "Mathematics II", creditHours: 6, semester: 2, majors: BOTH, types: [L, T] },
  { code: "PHYS 201", name: "Physics II", creditHours: 6, semester: 2, majors: BOTH, types: [L, T, B] },
  { code: "CSEN 201", name: "Programming Methodologies", creditHours: 6, semester: 2, majors: BOTH, types: [L, T, B] },
  { code: "ELCT 201", name: "Electronics I", creditHours: 5, semester: 2, majors: BOTH, types: [L, T, B] },
  { code: "MECH 201", name: "Engineering Mechanics", creditHours: 4, semester: 2, majors: BOTH, types: [L, T] },
  { code: "HUMA 201", name: "Technical Writing", creditHours: 2, semester: 2, majors: BOTH, types: [L, T], courseType: CourseType.HUMA },

  { code: "MATH 401", name: "Mathematics IV", creditHours: 4, semester: 4, majors: BOTH, types: [L, T] },
  { code: "CSEN 401", name: "Computer Organization", creditHours: 6, semester: 4, majors: BOTH, types: [L, T, B] },
  { code: "CSEN 402", name: "Analysis and Design of Algorithms", creditHours: 6, semester: 4, majors: [Major.CS], types: [L, T] },
  { code: "CSEN 403", name: "Object-Oriented Programming", creditHours: 6, semester: 4, majors: [Major.CS], types: [L, T, B] },
  { code: "DMET 401", name: "Computer Graphics", creditHours: 6, semester: 4, majors: [Major.DMET], types: [L, T, B] },
  { code: "ELCT 401", name: "Signals and Systems", creditHours: 6, semester: 4, majors: BOTH, types: [L, T] },

  { code: "CSEN 601", name: "Computer System Architecture", creditHours: 6, semester: 6, majors: [Major.CS], types: [L, T, B] },
  { code: "CSEN 602", name: "Operating Systems", creditHours: 6, semester: 6, majors: [Major.CS], types: [L, T, B] },
  { code: "CSEN 603", name: "Software Engineering", creditHours: 6, semester: 6, majors: [Major.CS], types: [L, T] },
  { code: "CSEN 604", name: "Data Base II", creditHours: 6, semester: 6, majors: [Major.CS], types: [L, T, B] },
  { code: "DMET 601", name: "Multimedia Computing", creditHours: 6, semester: 6, majors: [Major.DMET], types: [L, T, B] },
  { code: "MGMT 601", name: "Engineering Economics", creditHours: 4, semester: 6, majors: BOTH, types: [L, T] },

  { code: "CSEN 701", name: "Embedded Systems", creditHours: 6, semester: 7, majors: [Major.CS], types: [L, T, B] },
  { code: "CSEN 702", name: "Machine Learning", creditHours: 6, semester: 7, majors: [Major.CS], types: [L, T, B] },
  { code: "CSEN 703", name: "Advanced Computer Networks", creditHours: 6, semester: 7, majors: [Major.CS], types: [L, T] },
  { code: "DMET 701", name: "Human-Computer Interaction", creditHours: 6, semester: 7, majors: [Major.DMET], types: [L, T, B] },
  { code: "DMET 702", name: "Computer Animation", creditHours: 6, semester: 7, majors: [Major.DMET], types: [L, T, B] },
  { code: "HUMA 701", name: "Professional Ethics", creditHours: 2, semester: 7, majors: BOTH, types: [L, T], courseType: CourseType.HUMA },
];

/** The first `count` positive numbers that are not in `taken`. */
const freeNumbers = (count, taken) => {
  const out = [];
  for (let n = 1; out.length < count; n += 1) if (!taken.includes(n)) out.push(n);
  return out;
};

/**
 * Builds the whole catalogue.
 *
 * @param {Object[]} mockCourses - The semester 3 and 5 mock courses (seedData MOCK_COURSES).
 * @param {Object<string, Object>} mockSlots - Their existing slots by course code (seedData MOCK_SLOTS).
 * @param {Object<string, { groupNumber: number }>} mockSlotDefaults - Group number per slot type of those slots.
 * @returns {{ newCourses: Object[], courseCodes: string[], slots: Object[], groups: Object[] }}
 *   `groups[].entries` / `templates[].entries` reference slots by `{ courseCode, type, groupNumber }`.
 * @throws {Error} when a semester has too many courses or a room pool runs out.
 */
const buildCatalogue = (mockCourses, mockSlots, mockSlotDefaults) => {
  const catalogueCourses = [
    ...mockCourses.map((c) => ({
      code: c.code,
      semester: c.recommendedSemester,
      majors: c.majors,
      types: Object.keys(mockSlots[c.code] ?? {}),
      // The mock slot of each type already holds this group number.
      taken: Object.keys(mockSlots[c.code] ?? {}).map((type) => mockSlotDefaults[type].groupNumber),
    })),
    ...NEW_COURSES.map((c) => ({ code: c.code, semester: c.semester, majors: c.majors, types: c.types, taken: [] })),
  ];

  const newCourses = NEW_COURSES.map(
    ({ code, name, creditHours, semester, majors, courseType = CourseType.CORE }) => ({
      code,
      name,
      creditHours,
      recommendedSemester: semester,
      majors,
      courseType,
      offeringSeasons: [Season.WINTER],
    }),
  );

  const usedRooms = new Set();
  const allocate = (type, day, period) => {
    const room = ROOMS[type].find((r) => !usedRooms.has(`${day}|${period}|${r}`));
    if (!room) throw new Error(`No free ${type.toLowerCase()} room on ${DAYS[day]} period ${period}.`);
    usedRooms.add(`${day}|${period}|${room}`);
    return room;
  };

  const numbers = {}; // code -> type -> group numbers
  const slots = [];
  const semesters = [...new Set(catalogueCourses.map((c) => c.semester))].sort((a, b) => a - b);
  for (const semester of semesters) {
    const inSemester = catalogueCourses.filter((c) => c.semester === semester);
    if (inSemester.length > MAX_COURSES_PER_SEMESTER) {
      throw new Error(`Semester ${semester} has more than ${MAX_COURSES_PER_SEMESTER} courses.`);
    }
    inSemester.forEach((course, position) => {
      numbers[course.code] = {};
      const plans = [
        [L, LECTURE_GROUPS, (k) => [position, k % 2]],
        [T, TUTORIAL_GROUPS, (k) => [position + k, 2 + (k % 2)]],
        [B, LAB_GROUPS, (k) => [position + 2 * k + 1, 4]],
      ];
      for (const [type, count, cell] of plans) {
        if (!course.types.includes(type)) continue;
        numbers[course.code][type] = freeNumbers(count, course.taken);
        numbers[course.code][type].forEach((groupNumber, k) => {
          const [dayIndex, period] = cell(k);
          const [startTime, endTime] = PERIODS[period];
          const day = dayIndex % DAYS.length;
          slots.push({
            courseCode: course.code,
            type,
            groupNumber,
            day: DAYS[day],
            startTime,
            endTime,
            room: allocate(type, day, period),
            maxCapacity: CAPACITY[type],
          });
        });
      }
    });
  }

  const groups = [];
  for (const semester of semesters) {
    for (const major of BOTH) {
      const courses = catalogueCourses.filter((c) => c.semester === semester && c.majors.includes(major));
      if (courses.length === 0) continue;
      for (let g = 0; g < GROUPS_PER_SEMESTER; g += 1) {
        const slotRef = (course, type, k) => {
          const groupNumber = numbers[course.code][type]?.[k % numbers[course.code][type].length];
          return groupNumber === undefined ? null : { courseCode: course.code, type, groupNumber };
        };
        groups.push({
          major,
          semester,
          groupNumber: g + 1,
          entries: courses.map((course) => ({
            courseCode: course.code,
            lectureSlot: slotRef(course, L, g),
          })),
          templates: range(TEMPLATES_PER_GROUP, (t) => ({
            templateIdentifier: `T${pad(t)}`,
            publicationStatus: t <= PUBLISHED_TEMPLATES ? "PUBLISHED" : "UNPUBLISHED",
            entries: courses.map((course) => ({
              courseCode: course.code,
              lectureSlot: slotRef(course, L, g),
              tutorialSlot: slotRef(course, T, t - 1),
              labSlot: slotRef(course, B, t - 1),
            })),
          })),
        });
      }
    }
  }

  return { newCourses, courseCodes: catalogueCourses.map((c) => c.code), slots, groups };
};

module.exports = { buildCatalogue, DAYS };
