const { CourseEnrollment, CourseOffering } = require("../src/models");
const { eligibleCourseIds } = require("../src/services/eligibleCourses.service");

const ID = (n) => `64b00000000000000000000${n}`;
const STUDENT = { _id: ID(1), studentProfile: { major: "CS", currentSemester: 5 } };
const TERM = { _id: ID(2), season: "FALL" };

const offered = (n, course = {}) => ({
  _id: ID(n + 20),
  course: {
    _id: ID(n),
    majors: ["CS"],
    recommendedSemester: 3,
    offeringSeasons: ["FALL"],
    prerequisites: [],
    ...course,
  },
});

const run = async (passedCourses, offerings) => {
  jest.spyOn(CourseEnrollment, "find").mockReturnValue({
    select: () => ({ lean: async () => passedCourses.map((course) => ({ course })) }),
  });
  jest.spyOn(CourseOffering, "find").mockReturnValue({ populate: () => ({ lean: async () => offerings }) });
  return [...(await eligibleCourseIds(STUDENT, TERM))];
};

afterEach(() => jest.restoreAllMocks());

describe("eligibleCourseIds", () => {
  test("keeps a course that fits the student", async () => {
    expect(await run([], [offered(3)])).toEqual([ID(3)]);
  });

  test("drops passed, other-major, later-semester, off-season and unavailable courses", async () => {
    const offerings = [
      offered(3), // passed below
      offered(4, { majors: ["MCT"] }),
      offered(5, { recommendedSemester: 6 }),
      offered(6, { offeringSeasons: ["SPRING"] }),
      offered(7, { isAvailable: false }),
      offered(8),
    ];
    expect(await run([ID(3)], offerings)).toEqual([ID(8)]);
  });

  test("needs every prerequisite passed", async () => {
    const needs = offered(3, { prerequisites: [{ _id: ID(8) }, { _id: ID(9) }] });
    expect(await run([ID(8)], [needs])).toEqual([]);
    expect(await run([ID(8), ID(9)], [needs])).toEqual([ID(3)]);
  });
});
