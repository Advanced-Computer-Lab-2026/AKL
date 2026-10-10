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
  { code: "MATH 101", name: "Mathematics I", lectureHours: 4, tutorialHours: 4, labHours: 0, semester: 1, majors: BOTH, types: [L, T] },
  { code: "PHYS 101", name: "Physics I", lectureHours: 3, tutorialHours: 2, labHours: 1, semester: 1, majors: BOTH, types: [L, T, B] },
  { code: "CHEM 101", name: "Chemistry", lectureHours: 0, tutorialHours: 0, labHours: 2, semester: 1, majors: BOTH, types: [L, T, B] },
  { code: "CSEN 101", name: "Introduction to Computer Science", lectureHours: 2, tutorialHours: 2, labHours: 2, semester: 1, majors: BOTH, types: [L, T, B] },
  { code: "ENGD 101", name: "Engineering Drawing", lectureHours: 2, tutorialHours: 2, labHours: 0, semester: 1, majors: BOTH, types: [L, B] },
  { code: "HUMA 101", name: "Academic Writing", lectureHours: 0, tutorialHours: 2, labHours: 0, semester: 1, majors: BOTH, types: [T], courseType: CourseType.HUMA },

  { code: "MATH 201", name: "Mathematics II", lectureHours: 4, tutorialHours: 4, labHours: 0, semester: 2, majors: BOTH, types: [L, T] },
  { code: "PHYS 201", name: "Physics II", lectureHours: 3, tutorialHours: 2, labHours: 0, semester: 2, majors: BOTH, types: [L, T, B] },
  { code: "CSEN 201", name: "Programming Methodologies", lectureHours: 2, tutorialHours: 2, labHours: 2, semester: 2, majors: BOTH, types: [L, T, B] },
  { code: "ELCT 201", name: "Electronics I", lectureHours: 1, tutorialHours: 2, labHours: 0, semester: 2, majors: BOTH, types: [L, T, B] },
  { code: "MECH 201", name: "Engineering Mechanics", lectureHours: 2, tutorialHours: 2, labHours: 0, semester: 2, majors: BOTH, types: [L, T] },
  { code: "HUMA 201", name: "Technical Writing", lectureHours: 0, tutorialHours: 2, labHours: 0, semester: 2, majors: BOTH, types: [T], courseType: CourseType.HUMA },

  { code: "MATH 401", name: "Mathematics IV", lectureHours: 2, tutorialHours: 2, labHours: 0, semester: 4, majors: BOTH, types: [L, T] },
  { code: "CSEN 401", name: "Computer Organization", lectureHours: 2, tutorialHours: 2, labHours: 2, semester: 4, majors: BOTH, types: [L, T, B] },
  { code: "CSEN 402", name: "Analysis and Design of Algorithms", lectureHours: 2, tutorialHours: 2, labHours: 0, semester: 4, majors: [Major.CS], types: [L, T] },
  { code: "CSEN 403", name: "Object-Oriented Programming", lectureHours: 2, tutorialHours: 2, labHours: 2, semester: 4, majors: [Major.CS], types: [L, T, B] },
  { code: "DMET 401", name: "Computer Graphics", lectureHours: 2, tutorialHours: 2, labHours: 2, semester: 4, majors: [Major.DMET], types: [L, T, B] },
  { code: "ELCT 401", name: "Signals and Systems", lectureHours: 2, tutorialHours: 2, labHours: 2, semester: 4, majors: BOTH, types: [L, T] },

  { code: "CSEN 601", name: "Computer System Architecture", lectureHours: 2, tutorialHours: 2, labHours: 2, semester: 6, majors: [Major.CS], types: [L, T, B] },
  { code: "CSEN 602", name: "Operating Systems", lectureHours: 2, tutorialHours: 2, labHours: 0, semester: 6, majors: [Major.CS], types: [L, T, B] },
  { code: "CSEN 603", name: "Software Engineering", lectureHours: 2, tutorialHours: 0, labHours: 2, semester: 6, majors: [Major.CS], types: [L, T] },
  { code: "CSEN 604", name: "Data Base II", lectureHours: 2, tutorialHours: 0, labHours: 2, semester: 6, majors: [Major.CS], types: [L, T, B] },
  { code: "DMET 601", name: "Multimedia Computing", lectureHours: 2, tutorialHours: 0, labHours: 2, semester: 6, majors: [Major.DMET], types: [L, T, B] },
  { code: "MGMT 601", name: "Engineering Economics", lectureHours: 2, tutorialHours: 0, labHours: 0, semester: 6, majors: BOTH, types: [L, T] },

  { code: "CSEN 701", name: "Embedded Systems", lectureHours: 3, tutorialHours: 2, labHours: 0, semester: 7, majors: [Major.CS], types: [L, T, B] },
  { code: "CSEN 702", name: "Machine Learning", lectureHours: 3, tutorialHours: 2, labHours: 0, semester: 7, majors: [Major.CS], types: [L, T, B] },
  { code: "CSEN 703", name: "Advanced Computer Networks", lectureHours: 2, tutorialHours: 2, labHours: 0, semester: 7, majors: [Major.CS], types: [L, T] },
  { code: "DMET 701", name: "Human-Computer Interaction", lectureHours: 2, tutorialHours: 2, labHours: 2, semester: 7, majors: [Major.DMET], types: [L, T, B] },
  { code: "DMET 702", name: "Computer Animation", lectureHours: 3, tutorialHours: 2, labHours: 2, semester: 7, majors: [Major.DMET], types: [L, T, B] },
  { code: "HUMA 701", name: "Professional Ethics", lectureHours: 0, tutorialHours: 2, labHours: 0, semester: 7, majors: BOTH, types: [T], courseType: CourseType.HUMA },

  // Language courses are tutorial-only, as specified by the curriculum.
  { code: "AS 102", name: "English for Academic Purposes", lectureHours: 0, tutorialHours: 2, labHours: 0, semester: 1, majors: BOTH, types: [T], courseType: CourseType.HUMA },
  { code: "SM 101", name: "Scientific Methods", lectureHours: 0, tutorialHours: 2, labHours: 0, semester: 1, majors: BOTH, types: [T], courseType: CourseType.HUMA },
  { code: "CPS 402", name: "Communication and Presentation Skills", lectureHours: 0, tutorialHours: 2, labHours: 0, semester: 4, majors: BOTH, types: [T], courseType: CourseType.HUMA },
  { code: "RPW 401", name: "Research Paper Writing", lectureHours: 0, tutorialHours: 2, labHours: 0, semester: 4, majors: BOTH, types: [T], courseType: CourseType.HUMA },
  { code: "DE 101", name: "German 1", lectureHours: 0, tutorialHours: 4, labHours: 0, semester: 1, majors: BOTH, types: [T], courseType: CourseType.HUMA },
  { code: "DE 201", name: "German 2", lectureHours: 0, tutorialHours: 4, labHours: 0, semester: 2, majors: BOTH, types: [T], courseType: CourseType.HUMA },
  { code: "DE 303", name: "German 3", lectureHours: 0, tutorialHours: 4, labHours: 0, semester: 3, majors: BOTH, types: [T], courseType: CourseType.HUMA },
  { code: "DE 404", name: "German 4", lectureHours: 0, tutorialHours: 4, labHours: 0, semester: 4, majors: BOTH, types: [T], courseType: CourseType.HUMA },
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
  const additionalCourses = NEW_COURSES.filter(
    (course) => !mockCourses.some((mockCourse) => mockCourse.code === course.code),
  );
  const catalogueCourses = [
    ...mockCourses.filter((c) => mockSlots[c.code]).map((c) => ({
      code: c.code,
      semester: c.recommendedSemester,
      majors: c.majors,
      types: Object.keys(mockSlots[c.code] ?? {}),
      // The mock slot of each type already holds this group number.
      taken: Object.keys(mockSlots[c.code] ?? {}).map((type) => mockSlotDefaults[type].groupNumber),
    })),
    ...additionalCourses.map((c) => ({ code: c.code, semester: c.semester, majors: c.majors, types: c.types, taken: [] })),
  ];

  const newCourses = additionalCourses.map(
    ({ code, name, lectureHours, tutorialHours, labHours, semester, majors, courseType = CourseType.CORE }) => ({
      code,
      name,
      lectureHours,
      tutorialHours,
      labHours,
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
