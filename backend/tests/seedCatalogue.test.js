const { Course, SlotGroup } = require("../src/models");
const { buildCatalogue } = require("../src/scripts/seedCatalogue");
const { MOCK_COURSES, MOCK_SLOTS, MOCK_SLOT_GROUP_DEFAULTS } = require("../src/scripts/seedData");
const { findClash } = require("../src/services/scheduleEntry.service");

const catalogue = buildCatalogue(MOCK_COURSES, MOCK_SLOTS, MOCK_SLOT_GROUP_DEFAULTS);
const keyOf = ({ courseCode, type, groupNumber }) => `${courseCode}|${type}|${groupNumber}`;
const slotByKey = new Map(catalogue.slots.map((slot) => [keyOf(slot), slot]));
const fakeId = "64b000000000000000000008";

const refsOf = (entries) =>
  entries.flatMap((entry) => [entry.lectureSlot, entry.tutorialSlot, entry.labSlot].filter(Boolean));

describe("schedule catalogue", () => {
  test("is big enough to be useful", () => {
    expect(catalogue.newCourses.length).toBeGreaterThanOrEqual(25);
    expect(catalogue.slots.length).toBeGreaterThan(200);
    expect(catalogue.groups.length).toBeGreaterThanOrEqual(20);
    expect(catalogue.groups.every((g) => g.templates.length >= 3)).toBe(true);
  });

  test("covers semesters 1 to 7 for both majors", () => {
    for (const major of ["CS", "DMET"]) {
      const semesters = new Set(catalogue.groups.filter((g) => g.major === major).map((g) => g.semester));
      expect([...semesters].sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    }
  });

  test("new course codes do not collide with the mock courses", () => {
    const mockCodes = MOCK_COURSES.map((c) => c.code);
    const newCodes = catalogue.newCourses.map((c) => c.code);
    expect(new Set(newCodes).size).toBe(newCodes.length);
    expect(newCodes.filter((code) => mockCodes.includes(code))).toEqual([]);
  });

  test("every new course and slot passes the model rules", async () => {
    for (const course of catalogue.newCourses) {
      await expect(new Course({ ...course, createdBy: fakeId }).validate()).resolves.toBeUndefined();
    }
    for (const { courseCode, ...slot } of catalogue.slots) {
      await expect(
        new SlotGroup({ ...slot, offering: fakeId, term: fakeId }).validate(),
      ).resolves.toBeUndefined();
    }
  });

  test("slot keys are unique and never reuse a mock slot's group number", () => {
    expect(slotByKey.size).toBe(catalogue.slots.length);
    for (const { courseCode, type, groupNumber } of catalogue.slots) {
      const mock = MOCK_SLOTS[courseCode]?.[type];
      if (mock) expect(groupNumber).not.toBe(MOCK_SLOT_GROUP_DEFAULTS[type].groupNumber);
    }
  });

  test("no room is booked twice at the same time", () => {
    const seen = new Set();
    for (const { day, startTime, room } of catalogue.slots) {
      const key = `${day}|${startTime}|${room}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });

  test("every group and template reference points at a slot of the right course and type", () => {
    for (const group of catalogue.groups) {
      for (const entries of [group.entries, ...group.templates.map((t) => t.entries)]) {
        for (const entry of entries) {
          for (const [field, type] of [["lectureSlot", "LECTURE"], ["tutorialSlot", "TUTORIAL"], ["labSlot", "LAB"]]) {
            const ref = entry[field];
            if (!ref) continue;
            expect(slotByKey.has(keyOf(ref))).toBe(true);
            expect(ref).toMatchObject({ courseCode: entry.courseCode, type });
          }
        }
      }
    }
  });

  test("a group holds lectures only, and a template shares its group's lectures", () => {
    for (const group of catalogue.groups) {
      expect(group.entries.every((e) => e.tutorialSlot === undefined && e.labSlot === undefined)).toBe(true);
      for (const template of group.templates) {
        expect(template.entries.map((e) => e.lectureSlot)).toEqual(group.entries.map((e) => e.lectureSlot));
      }
    }
  });

  test("no group and no template has a time clash", () => {
    for (const group of catalogue.groups) {
      for (const entries of [group.entries, ...group.templates.map((t) => t.entries)]) {
        const week = refsOf(entries).map((ref) => slotByKey.get(keyOf(ref)));
        expect(findClash(week)).toBeNull();
      }
    }
  });

  test("the identifiers within a group are unique and some templates stay unpublished", () => {
    for (const group of catalogue.groups) {
      const ids = group.templates.map((t) => t.templateIdentifier);
      expect(new Set(ids).size).toBe(ids.length);
      expect(group.templates.some((t) => t.publicationStatus === "UNPUBLISHED")).toBe(true);
      expect(group.templates.some((t) => t.publicationStatus === "PUBLISHED")).toBe(true);
    }
  });

  test("the lab-only mock course gets a lab but no lecture", () => {
    const group = catalogue.groups.find((g) => g.major === "CS" && g.semester === 3);
    const entry = group.entries.find((e) => e.courseCode === "PHYSP 301");
    expect(entry.lectureSlot).toBeNull();
    const template = group.templates[0].entries.find((e) => e.courseCode === "PHYSP 301");
    expect(template.labSlot).toBeTruthy();
    expect(template.tutorialSlot).toBeNull();
  });
});
