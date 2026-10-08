/**
 * @file seedData.js
 * @description Development accounts for `npm run seed`.
 * To grow to the evaluation set (1 coordinator, 1 administrator, 5 advisors,
 * 10 advising students), append entries to the arrays below. Students point to
 * their advisor by email, so no ids are needed here.
 */

const {
  AcademicStanding,
  AdvisingReason,
  AdvisingWorkflowStatus,
  CourseType,
  Major,
  NormalWorkflowStatus,
  Role,
  ScheduleType,
  Season,
  SlotType,
  StudentType,
} = require("../models/enums");

/** Fixed date so re-running the seed produces identical documents. */
const SEED_DATE = new Date("2026-09-01T00:00:00Z");

/** Coordinator and administrator accounts (@guc.edu.eg). */
const STAFF = [
  {
    fullName: "Mona Hassan",
    email: "mona.hassan@guc.edu.eg",
    role: Role.COORDINATOR,
  },
  {
    fullName: "Karim Adel",
    email: "karim.adel@guc.edu.eg",
    role: Role.ADMINISTRATOR,
  },
];

/** Advisor accounts (@guc.edu.eg). Added to the advising system by the administrator. */
const ADVISORS = [
  { fullName: "Nada Fawzy", email: "nada.fawzy@guc.edu.eg" },
  { fullName: "Omar Sherif", email: "omar.sherif@guc.edu.eg" },
];

/**
 * Student accounts (@student.guc.edu.eg).
 * `advisorEmail` (advising students only) assigns a current advisor.
 */
const STUDENTS = [
  {
    fullName: "Sara Ahmed",
    email: "sara.ahmed@student.guc.edu.eg",
    studentProfile: {
      studentId: "58-12345",
      studentType: StudentType.NORMAL,
      major: Major.CS,
      currentSemester: 5,
      studyGroup: "T5",
      gpa: 1.84,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
    },
  },
  {
    fullName: "Youssef Ali",
    email: "youssef.ali@student.guc.edu.eg",
    advisorEmail: "nada.fawzy@guc.edu.eg",
    studentProfile: {
      studentId: "55-4321",
      studentType: StudentType.ADVISING,
      major: Major.CS,
      currentSemester: 3,
      studyGroup: "T12",
      gpa: 3.92,
      academicStanding: AcademicStanding.PROBATION,
      advisingReason: AdvisingReason.PROBATION,
    },
  },
  {
    fullName: "Laila Mahmoud",
    email: "laila.mahmoud@student.guc.edu.eg",
    studentProfile: {
      studentId: "61-23456",
      studentType: StudentType.ADVISING,
      major: Major.DMET,
      currentSemester: 4,
      studyGroup: "D3",
      gpa: 2.41,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      advisingReason: AdvisingReason.FAILED_COURSES,
    },
  },
  {
    fullName: "Hana Tarek",
    email: "hana.tarek@student.guc.edu.eg",
    isActive: false,
    studentProfile: {
      studentId: "63-10987",
      studentType: StudentType.NORMAL,
      major: Major.CS,
      currentSemester: 2,
      studyGroup: "T8",
      gpa: 2.1,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
    },
  },
  // ---- More students, to cover every schedule state on the Courses page ----
  // Normal students.
  {
    fullName: "Omar Khaled",
    email: "omar.khaled@student.guc.edu.eg",
    studentProfile: {
      studentId: "58-20111",
      studentType: StudentType.NORMAL,
      major: Major.CS,
      currentSemester: 3,
      studyGroup: "T3",
      gpa: 1.62,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
    },
  },
  {
    fullName: "Mariam Saeed",
    email: "mariam.saeed@student.guc.edu.eg",
    studentProfile: {
      studentId: "61-20222",
      studentType: StudentType.NORMAL,
      major: Major.DMET,
      currentSemester: 5,
      studyGroup: "D7",
      gpa: 1.95,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
    },
  },
  {
    fullName: "Adam Mostafa",
    email: "adam.mostafa@student.guc.edu.eg",
    studentProfile: {
      studentId: "58-20333",
      studentType: StudentType.NORMAL,
      major: Major.CS,
      currentSemester: 3,
      studyGroup: "T4",
      gpa: 2.3,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
    },
  },
  {
    fullName: "Dina Fathy",
    email: "dina.fathy@student.guc.edu.eg",
    studentProfile: {
      studentId: "61-20444",
      studentType: StudentType.NORMAL,
      major: Major.DMET,
      currentSemester: 5,
      studyGroup: "D8",
      gpa: 1.48,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
    },
  },
  {
    fullName: "Ziad Hossam",
    email: "ziad.hossam@student.guc.edu.eg",
    studentProfile: {
      studentId: "62-20555",
      studentType: StudentType.NORMAL,
      major: Major.CS,
      currentSemester: 3,
      studyGroup: "T9",
      gpa: 2.05,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
    },
  },
  {
    fullName: "Nour Sherif",
    email: "nour.sherif@student.guc.edu.eg",
    studentProfile: {
      studentId: "61-20666",
      studentType: StudentType.NORMAL,
      major: Major.DMET,
      currentSemester: 5,
      studyGroup: "D9",
      gpa: 2.7,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
    },
  },
  // Advising students.
  {
    fullName: "Farida Samir",
    email: "farida.samir@student.guc.edu.eg",
    advisorEmail: "omar.sherif@guc.edu.eg",
    studentProfile: {
      studentId: "59-30111",
      studentType: StudentType.ADVISING,
      major: Major.DMET,
      currentSemester: 5,
      studyGroup: "D2",
      gpa: 2.6,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      advisingReason: AdvisingReason.TRANSFER,
    },
  },
  {
    fullName: "Tamer Wael",
    email: "tamer.wael@student.guc.edu.eg",
    advisorEmail: "nada.fawzy@guc.edu.eg",
    studentProfile: {
      studentId: "56-30222",
      studentType: StudentType.ADVISING,
      major: Major.CS,
      currentSemester: 5,
      studyGroup: "T14",
      gpa: 3.4,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      advisingReason: AdvisingReason.FAILED_COURSES,
    },
  },
  {
    fullName: "Yara Magdy",
    email: "yara.magdy@student.guc.edu.eg",
    advisorEmail: "omar.sherif@guc.edu.eg",
    studentProfile: {
      studentId: "57-30333",
      studentType: StudentType.ADVISING,
      major: Major.CS,
      currentSemester: 5,
      studyGroup: "T15",
      gpa: 3.1,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      advisingReason: AdvisingReason.UNATTENDED_COURSES,
    },
  },
  {
    fullName: "Hassan Ibrahim",
    email: "hassan.ibrahim@student.guc.edu.eg",
    advisorEmail: "nada.fawzy@guc.edu.eg",
    studentProfile: {
      studentId: "55-30444",
      studentType: StudentType.ADVISING,
      major: Major.CS,
      currentSemester: 5,
      studyGroup: "T16",
      gpa: 2.9,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      advisingReason: AdvisingReason.UNDECLARED_MAJOR,
    },
  },
  {
    fullName: "Malak Nabil",
    email: "malak.nabil@student.guc.edu.eg",
    studentProfile: {
      studentId: "60-30555",
      studentType: StudentType.ADVISING,
      major: Major.DMET,
      currentSemester: 5,
      studyGroup: "D4",
      gpa: 4.1,
      academicStanding: AcademicStanding.PROBATION,
      advisingReason: AdvisingReason.PROBATION,
    },
  },
  // ---- More advising students (Req 36): every advising status, and enough
  // students that a 10-per-page list needs a second page. ----
  {
    fullName: "Salma Adel",
    email: "salma.adel@student.guc.edu.eg",
    advisorEmail: "nada.fawzy@guc.edu.eg",
    studentProfile: {
      studentId: "58-40111",
      studentType: StudentType.ADVISING,
      major: Major.CS,
      currentSemester: 5,
      studyGroup: "T17",
      gpa: 3.3,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      advisingReason: AdvisingReason.FAILED_COURSES,
    },
  },
  {
    fullName: "Mostafa Hany",
    email: "mostafa.hany@student.guc.edu.eg",
    advisorEmail: "omar.sherif@guc.edu.eg",
    studentProfile: {
      studentId: "57-40222",
      studentType: StudentType.ADVISING,
      major: Major.CS,
      currentSemester: 5,
      studyGroup: "T18",
      gpa: 3.6,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      advisingReason: AdvisingReason.UNATTENDED_COURSES,
    },
  },
  {
    fullName: "Nadine Kamal",
    email: "nadine.kamal@student.guc.edu.eg",
    advisorEmail: "nada.fawzy@guc.edu.eg",
    studentProfile: {
      studentId: "59-40333",
      studentType: StudentType.ADVISING,
      major: Major.DMET,
      currentSemester: 5,
      studyGroup: "D5",
      gpa: 4.0,
      academicStanding: AcademicStanding.PROBATION,
      advisingReason: AdvisingReason.PROBATION,
    },
  },
  {
    fullName: "Seif Hamdy",
    email: "seif.hamdy@student.guc.edu.eg",
    advisorEmail: "omar.sherif@guc.edu.eg",
    studentProfile: {
      studentId: "56-40444",
      studentType: StudentType.ADVISING,
      major: Major.CS,
      currentSemester: 5,
      studyGroup: "T19",
      gpa: 2.8,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      advisingReason: AdvisingReason.TRANSFER,
    },
  },
  {
    fullName: "Habiba Ashraf",
    email: "habiba.ashraf@student.guc.edu.eg",
    studentProfile: {
      studentId: "60-40555",
      studentType: StudentType.ADVISING,
      major: Major.DMET,
      currentSemester: 5,
      studyGroup: "D6",
      gpa: 3.0,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      advisingReason: AdvisingReason.UNDECLARED_MAJOR,
    },
  },
  {
    fullName: "Ali Mansour",
    email: "ali.mansour@student.guc.edu.eg",
    advisorEmail: "nada.fawzy@guc.edu.eg",
    studentProfile: {
      studentId: "58-40666",
      studentType: StudentType.ADVISING,
      major: Major.CS,
      currentSemester: 5,
      studyGroup: "T20",
      gpa: 3.7,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      advisingReason: AdvisingReason.FAILED_COURSES,
    },
  },
  {
    fullName: "Jana Wagdy",
    email: "jana.wagdy@student.guc.edu.eg",
    advisorEmail: "omar.sherif@guc.edu.eg",
    studentProfile: {
      studentId: "61-40777",
      studentType: StudentType.ADVISING,
      major: Major.DMET,
      currentSemester: 5,
      studyGroup: "D10",
      gpa: 2.6,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      advisingReason: AdvisingReason.TRANSFER,
    },
  },
  {
    fullName: "Khaled Fouad",
    email: "khaled.fouad@student.guc.edu.eg",
    advisorEmail: "omar.sherif@guc.edu.eg",
    studentProfile: {
      studentId: "55-40888",
      studentType: StudentType.ADVISING,
      major: Major.CS,
      currentSemester: 5,
      studyGroup: "T21",
      gpa: 3.9,
      academicStanding: AcademicStanding.PROBATION,
      advisingReason: AdvisingReason.PROBATION,
    },
  },
  {
    fullName: "Rana Said",
    email: "rana.said@student.guc.edu.eg",
    isActive: false,
    studentProfile: {
      studentId: "62-40999",
      studentType: StudentType.ADVISING,
      major: Major.DMET,
      currentSemester: 5,
      studyGroup: "D11",
      gpa: 3.2,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      advisingReason: AdvisingReason.UNATTENDED_COURSES,
    },
  },
  {
    fullName: "Hoda Samy",
    email: "hoda.samy@student.guc.edu.eg",
    advisorEmail: "omar.sherif@guc.edu.eg",
    studentProfile: {
      studentId: "59-41000",
      studentType: StudentType.ADVISING,
      major: Major.CS,
      currentSemester: 5,
      studyGroup: "T22",
      gpa: 3.4,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      advisingReason: AdvisingReason.FAILED_COURSES,
    },
  },
];

// ---------------------------------------------------------------------------
// MOCK DATA for Req 32 (registered courses). Placeholder values for the test
// database only; real data will come from the academic term, course catalogue,
// course offering and schedule features (Reqs 16, 18, 22, 30, 81).
// ---------------------------------------------------------------------------

/**
 * Placeholder "current term" until the academic term feature exists. The dates
 * are deliberately wide so the term still contains "today" when the seed is re-run.
 */
const MOCK_TERM = {
  academicYear: "2026-2027",
  season: Season.WINTER,
  termStart: new Date("2026-09-01T00:00:00Z"),
  termEnd: new Date("2027-08-31T23:59:59Z"),
  teachingStart: new Date("2026-09-20T00:00:00Z"),
  teachingEnd: new Date("2027-01-15T00:00:00Z"),
  advisingDeadline: new Date("2026-10-15T00:00:00Z"),
  swapDeadline: new Date("2026-10-31T00:00:00Z"),
};

const BOTH_MAJORS = [Major.CS, Major.DMET];

/**
 * Mock catalogue. creditHours is the "Total Hours" column of the curriculum
 * sheet; recommendedSemester and majors are taken from it. `courseType` and
 * `offeringSeasons` are PLACEHOLDERS (the sheet gives no value for them here).
 * Codes are uppercase because the Course model uppercases them, so the sheet's
 * "PHYSt 301" / "PHYSp 301" are stored as "PHYST 301" / "PHYSP 301".
 */
const MOCK_COURSES = [
  { code: "MATH 301", name: "Mathematics III", creditHours: 8, recommendedSemester: 3, majors: BOTH_MAJORS },
  { code: "PHYST 301", name: "Physics III (t)", creditHours: 5, recommendedSemester: 3, majors: BOTH_MAJORS },
  { code: "PHYSP 301", name: "Physics III (p)", creditHours: 2, recommendedSemester: 3, majors: BOTH_MAJORS },
  { code: "ELCT 301", name: "Electric Circuits I", creditHours: 6, recommendedSemester: 3, majors: BOTH_MAJORS },
  { code: "CSEN 301", name: "Data Structures and Algorithms", creditHours: 6, recommendedSemester: 3, majors: BOTH_MAJORS },
  { code: "MATH 501", name: "Mathematics V", creditHours: 4, recommendedSemester: 5, majors: BOTH_MAJORS },
  { code: "CSEN 501", name: "Data Base I", creditHours: 6, recommendedSemester: 5, majors: BOTH_MAJORS },
  { code: "CSEN 503", name: "Introduction to Communication Networks", creditHours: 4, recommendedSemester: 5, majors: BOTH_MAJORS },
  { code: "CSEN 605", name: "Digital System Design", creditHours: 4, recommendedSemester: 5, majors: BOTH_MAJORS },
  { code: "CSEN 502", name: "Theory of Computation", creditHours: 6, recommendedSemester: 5, majors: [Major.CS] },
].map((course) => ({
  ...course,
  courseType: CourseType.CORE, // PLACEHOLDER
  offeringSeasons: [Season.WINTER], // PLACEHOLDER
}));

const SEMESTER_3_COURSES = [
  "MATH 301",
  "PHYST 301",
  "PHYSP 301",
  "ELCT 301",
  "CSEN 301",
];
/** Semester 5 courses common to both majors (CSEN 502 is CS only). */
const SEMESTER_5_COMMON_COURSES = ["MATH 501", "CSEN 501", "CSEN 503", "CSEN 605"];

/**
 * Mock slot groups (Req 33) for the mock offerings: ONE slot per type per course,
 * as ScheduleEntry allows (lectureSlot / tutorialSlot / labSlot). Which types a
 * course has comes from the curriculum sheet:
 * - lecture + tutorial + lab: CSEN 301, CSEN 501, ELCT 301
 * - lecture + tutorial only:  CSEN 502, CSEN 503, CSEN 605, MATH 301, MATH 501, PHYST 301
 * - lab only:                 PHYSP 301
 * Days, times and rooms are PLACEHOLDERS on GUC-style periods, Saturday to
 * Thursday. Every student of a semester shares these slots, so within each
 * semester no two slots overlap (no student ever has a clash).
 */
const PERIOD_1 = { startTime: "08:15", endTime: "09:45" };
const PERIOD_2 = { startTime: "10:00", endTime: "11:30" };
const PERIOD_3 = { startTime: "11:45", endTime: "13:15" };

const MOCK_SLOTS = {
  // Semester 3
  "MATH 301": {
    [SlotType.LECTURE]: { day: "SATURDAY", ...PERIOD_1, room: "H1" },
    [SlotType.TUTORIAL]: { day: "SUNDAY", ...PERIOD_2, room: "C3.201" },
  },
  "PHYST 301": {
    [SlotType.LECTURE]: { day: "SATURDAY", ...PERIOD_2, room: "H2" },
    [SlotType.TUTORIAL]: { day: "MONDAY", ...PERIOD_1, room: "C3.105" },
  },
  "PHYSP 301": {
    [SlotType.LAB]: { day: "TUESDAY", ...PERIOD_3, room: "Physics Lab 1" },
  },
  "ELCT 301": {
    [SlotType.LECTURE]: { day: "SUNDAY", ...PERIOD_1, room: "H13" },
    [SlotType.TUTORIAL]: { day: "MONDAY", ...PERIOD_2, room: "C5.110" },
    [SlotType.LAB]: { day: "WEDNESDAY", ...PERIOD_1, room: "Electronics Lab" },
  },
  "CSEN 301": {
    [SlotType.LECTURE]: { day: "SATURDAY", ...PERIOD_3, room: "H5" },
    [SlotType.TUTORIAL]: { day: "TUESDAY", ...PERIOD_1, room: "C7.201" },
    [SlotType.LAB]: { day: "THURSDAY", ...PERIOD_2, room: "C7.02" },
  },
  // Semester 5
  "CSEN 501": {
    [SlotType.LECTURE]: { day: "SATURDAY", ...PERIOD_1, room: "H8" },
    [SlotType.TUTORIAL]: { day: "SUNDAY", ...PERIOD_2, room: "C7.301" },
    [SlotType.LAB]: { day: "MONDAY", ...PERIOD_3, room: "C7.03" },
  },
  "CSEN 502": {
    [SlotType.LECTURE]: { day: "SATURDAY", ...PERIOD_2, room: "H8" },
    [SlotType.TUTORIAL]: { day: "MONDAY", ...PERIOD_1, room: "C7.302" },
  },
  "CSEN 503": {
    [SlotType.LECTURE]: { day: "SUNDAY", ...PERIOD_1, room: "H10" },
    [SlotType.TUTORIAL]: { day: "TUESDAY", ...PERIOD_2, room: "C7.303" },
  },
  "CSEN 605": {
    [SlotType.LECTURE]: { day: "SUNDAY", ...PERIOD_3, room: "H12" },
    [SlotType.TUTORIAL]: { day: "WEDNESDAY", ...PERIOD_1, room: "C7.304" },
  },
  "MATH 501": {
    [SlotType.LECTURE]: { day: "TUESDAY", ...PERIOD_1, room: "H1" },
    [SlotType.TUTORIAL]: { day: "WEDNESDAY", ...PERIOD_2, room: "C3.204" },
  },
};

/** Group number and capacity per slot type for the mock slot groups (placeholders). */
const MOCK_SLOT_GROUP_DEFAULTS = {
  [SlotType.LECTURE]: { groupNumber: 1, maxCapacity: 250 },
  [SlotType.TUTORIAL]: { groupNumber: 2, maxCapacity: 25 },
  [SlotType.LAB]: { groupNumber: 2, maxCapacity: 20 },
};

/**
 * Mock schedules for the mock term, by student email. The courses a student
 * is "registered" for are the courses in their schedule entries (one entry per
 * course, no slots), and only visible schedules count (see
 * REGISTERED_COURSES_VISIBILITY in services/studentCourses.service.js):
 * - Sara (normal): STANDARD, SCHEDULE_ASSIGNED, 5 courses, 27 credit hours.
 * - Youssef (advising): ADVISING, PROCESSED by his advisor, 5 courses, 24 credit hours.
 * - Laila (advising): ADVISING, still a DRAFT, so her courses stay hidden.
 */
const MOCK_SCHEDULES = {
  "sara.ahmed@student.guc.edu.eg": {
    scheduleType: ScheduleType.STANDARD,
    workflowStatus: NormalWorkflowStatus.SCHEDULE_ASSIGNED,
    courses: ["MATH 301", "PHYST 301", "PHYSP 301", "ELCT 301", "CSEN 301"],
  },
  "youssef.ali@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.PROCESSED,
    processedByEmail: "nada.fawzy@guc.edu.eg",
    statusUpdatedAt: "2026-10-05T09:30:00Z",
    courses: ["CSEN 501", "CSEN 503", "CSEN 502", "MATH 501", "CSEN 605"],
  },
  "laila.mahmoud@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.DRAFT,
    blockingStep: "Advisor to finish the draft",
    statusUpdatedAt: "2026-10-01T11:00:00Z",
    courses: ["CSEN 501", "MATH 501"],
  },
  // ---- More scenarios (see the table in the README / hand-over notes) ----
  // Normal students: every other NormalWorkflowStatus, all visible.
  "omar.khaled@student.guc.edu.eg": {
    scheduleType: ScheduleType.STANDARD,
    workflowStatus: NormalWorkflowStatus.SWAP_REQUEST_OPEN,
    courses: SEMESTER_3_COURSES,
  },
  "mariam.saeed@student.guc.edu.eg": {
    scheduleType: ScheduleType.STANDARD,
    workflowStatus: NormalWorkflowStatus.SWAP_COMPLETED,
    courses: SEMESTER_5_COMMON_COURSES,
  },
  "adam.mostafa@student.guc.edu.eg": {
    scheduleType: ScheduleType.STANDARD,
    workflowStatus: NormalWorkflowStatus.SWAP_EXPIRED,
    courses: SEMESTER_3_COURSES,
  },
  "dina.fathy@student.guc.edu.eg": {
    scheduleType: ScheduleType.STANDARD,
    workflowStatus: NormalWorkflowStatus.SWAP_WITHDRAWN,
    courses: SEMESTER_5_COMMON_COURSES,
  },
  // Ziad (normal) deliberately has NO schedule: "assigned yet" empty state.
  // Nour (normal): a visible schedule that has no courses in it (EMPTY).
  "nour.sherif@student.guc.edu.eg": {
    scheduleType: ScheduleType.STANDARD,
    workflowStatus: NormalWorkflowStatus.SCHEDULE_ASSIGNED,
    courses: [],
  },
  // Advising students: one more PROCESSED (visible) and three hidden states.
  "farida.samir@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.PROCESSED,
    processedByEmail: "omar.sherif@guc.edu.eg",
    statusUpdatedAt: "2026-10-02T13:15:00Z",
    courses: ["CSEN 501", "CSEN 503", "MATH 501"],
  },
  "tamer.wael@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW,
    blockingStep: "Waiting for the student to review the schedule",
    statusUpdatedAt: "2026-10-06T10:00:00Z",
    courses: ["CSEN 501", "CSEN 503", "CSEN 502", "MATH 501", "CSEN 605"],
  },
  "yara.magdy@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.CHANGE_REQUEST_PENDING,
    blockingStep: "Advisor to answer a slot-change request",
    statusUpdatedAt: "2026-10-07T08:45:00Z",
    courses: ["CSEN 501", "CSEN 502", "MATH 501"],
  },
  "hassan.ibrahim@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.REOPENED,
    blockingStep: "Advisor to rebuild the schedule after reopening",
    statusUpdatedAt: "2026-10-03T15:20:00Z",
    courses: ["CSEN 501", "CSEN 503", "MATH 501", "CSEN 605"],
  },
  // Malak (advising) deliberately has NO schedule: not finalized yet.
  // ---- Schedules for the extra advising students (Req 36). blockingStep and
  // statusUpdatedAt are PLACEHOLDERS: their real values come from the advising
  // workflow features, and blockingStep has no defined values yet (SchemaPlan Q7).
  "salma.adel@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.PENDING_APPROVAL,
    blockingStep: "Waiting for coordinator approval",
    statusUpdatedAt: "2026-10-04T12:00:00Z",
    courses: ["CSEN 501", "CSEN 502", "MATH 501"],
  },
  "mostafa.hany@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.AWAITING_PAYMENT_CHOICE,
    blockingStep: "Waiting for the student to choose a payment option",
    statusUpdatedAt: "2026-10-06T14:30:00Z",
    courses: ["CSEN 501", "CSEN 503", "CSEN 502", "MATH 501", "CSEN 605"],
  },
  "nadine.kamal@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.DEFERRED_TO_NEXT_INSTALLMENT,
    blockingStep: "Extra hours deferred to the next installment",
    statusUpdatedAt: "2026-09-29T09:00:00Z",
    courses: SEMESTER_5_COMMON_COURSES,
  },
  "seif.hamdy@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.READY_TO_PROCESS,
    blockingStep: "Advisor to process the schedule",
    statusUpdatedAt: "2026-10-07T10:10:00Z",
    courses: ["CSEN 501", "CSEN 503", "MATH 501"],
  },
  "habiba.ashraf@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.NOT_STARTED,
    blockingStep: "Waiting for an advisor to be assigned",
    statusUpdatedAt: "2026-09-25T08:00:00Z",
    courses: [],
  },
  "ali.mansour@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.DRAFT,
    blockingStep: "Advisor to finish the draft",
    statusUpdatedAt: "2026-10-02T16:40:00Z",
    courses: ["CSEN 501", "CSEN 605"],
  },
  "jana.wagdy@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.PROCESSED,
    processedByEmail: "omar.sherif@guc.edu.eg",
    statusUpdatedAt: "2026-09-30T11:25:00Z",
    courses: ["MATH 501", "CSEN 503", "CSEN 605"],
  },
  "khaled.fouad@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.CHANGE_REQUEST_PENDING,
    blockingStep: "Advisor to answer a slot-change request",
    statusUpdatedAt: "2026-10-05T16:05:00Z",
    courses: ["CSEN 501", "CSEN 502", "CSEN 503"],
  },
  "hoda.samy@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW,
    blockingStep: "Waiting for the student to review the schedule",
    statusUpdatedAt: "2026-10-03T09:50:00Z",
    courses: ["CSEN 501", "CSEN 502", "MATH 501", "CSEN 605"],
  },
  // Rana (advising, inactive) deliberately has NO schedule.
};

module.exports = {
  SEED_DATE,
  STAFF,
  ADVISORS,
  STUDENTS,
  MOCK_TERM,
  MOCK_COURSES,
  MOCK_SCHEDULES,
  MOCK_SLOTS,
  MOCK_SLOT_GROUP_DEFAULTS,
};
