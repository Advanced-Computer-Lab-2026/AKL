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
const { toTermDates } = require("../utils/termDates");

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
  {
    fullName: "Mariam Abouelnaga",
    email: "mariam.abouelnaga@student.guc.edu.eg",
    studentProfile: {
      studentId: "58-20001",
      studentType: StudentType.NORMAL,
      major: Major.CS,
      currentSemester: 7,
      studyGroup: "T5",
      gpa: 1.5,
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
 * The seeded "current" winter term, shared by every seed script so there is
 * exactly one. Dates go through the same end-of-day rules as the API
 * (utils/termDates.js). The next term can be created from the Administrator's
 * Academic terms page once these dates pass.
 */
const MOCK_TERM = {
  academicYear: "2026-2027",
  season: Season.WINTER,
  ...toTermDates({
    termStart: "2026-09-01",
    termEnd: "2027-01-31",
    teachingStart: "2026-09-20",
    teachingEnd: "2027-01-10",
    advisingDeadline: "2026-10-15",
    swapDeadline: "2026-10-31",
  }),
};

const BOTH_MAJORS = [Major.CS, Major.DMET];

/**
 * Mock catalogue. Component hours are taken from the curriculum
 * sheet; recommendedSemester and majors are taken from it. `courseType` and
 * `offeringSeasons` are PLACEHOLDERS (the sheet gives no value for them here).
 * `prerequisiteCodes` are resolved to Course references by the seed script.
 * Codes are uppercase because the Course model uppercases them, so the sheet's
 * "PHYSt 301" / "PHYSp 301" are stored as "PHYST 301" / "PHYSP 301".
 */
const MOCK_COURSES = [
  // ───────────── Semester 1 ─────────────
  {
    code: "CSEN 102",
    name: "Introduction to Computer Science",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 1,
    majors: BOTH_MAJORS,
  },
  {
    code: "MATH 103",
    name: "Maths",
    lectureHours: 4,
    tutorialHours: 4,
    labHours: 0,
    recommendedSemester: 1,
    majors: BOTH_MAJORS,
  },
  {
    code: "CHEMP 102",
    name: "Chemistry",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 2,
    recommendedSemester: 1,
    majors: BOTH_MAJORS,
  },
  {
    code: "CHEMT 102",
    name: "Chemistry",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 1,
    majors: BOTH_MAJORS,
  },
  {
    code: "PHYS 101",
    name: "Physics",
    lectureHours: 3,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 1,
    majors: BOTH_MAJORS,
  },
  {
    code: "EDPT 201",
    name: "Production Technology",
    lectureHours: 1,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 1,
    majors: BOTH_MAJORS,
  },

  // ───────────── Semester 2 ─────────────
  {
    code: "MATH 203",
    name: "Mathematics I",
    lectureHours: 4,
    tutorialHours: 4,
    labHours: 0,
    recommendedSemester: 2,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["MATH 103"],
  },
  {
    code: "PHYS 202",
    name: "Physics II",
    lectureHours: 3,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 2,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["PHYS 101"],
  },
  {
    code: "CSEN 202",
    name: "Introduction to Computer Programming",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 2,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["CSEN 102"],
  },
  {
    code: "ENGD 301",
    name: "Engineering Drawing & Design",
    lectureHours: 1,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 2,
    majors: BOTH_MAJORS,
  },
  {
    code: "ELCT 201",
    name: "Digital Logic Design",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 2,
    majors: BOTH_MAJORS,
  },

  // ───────────── Semester 3 ─────────────
  {
    code: "MATH 301",
    name: "Mathematics III",
    lectureHours: 4,
    tutorialHours: 4,
    labHours: 0,
    recommendedSemester: 3,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["MATH 103", "MATH 203"],
  },
  {
    code: "PHYSP 301",
    name: "Physics III (p)",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 2,
    recommendedSemester: 3,
    majors: BOTH_MAJORS,
  },
  {
    code: "PHYST 301",
    name: "Physics III (t)",
    lectureHours: 3,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 3,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["PHYS 101", "PHYS 202"],
  },
  {
    code: "ELCT 301",
    name: "Electric Circuits I",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 3,
    majors: BOTH_MAJORS,
  },
  {
    code: "CSEN 301",
    name: "Data Structures and Algorithms",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 3,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["CSEN 102", "CSEN 202"],
  },

  // ───────────── Semester 4 ─────────────
  {
    code: "MATH 401",
    name: "Mathematics IV Probability and Statistics",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 4,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["MATH 103", "MATH 203", "MATH 301"],
  },
  {
    code: "CSEN 403",
    name: "Concepts of Programming Languages",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 4,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["CSEN 202"],
  },
  {
    code: "CSIS 402",
    name: "Computer Organization and System Programming",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 4,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["ELCT 201"],
  },
  {
    code: "CSEN 401",
    name: "Computer Programming Lab",
    lectureHours: 2,
    tutorialHours: 0,
    labHours: 2,
    recommendedSemester: 4,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["CSEN 202", "CSEN 301"],
  },
  {
    code: "ELCT 401",
    name: "Electric Circuits II",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 4,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["ELCT 301"],
  },
  {
    code: "COMM 401",
    name: "Signal and System Theory",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 4,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["MATH 103"],
  },

  // ───────────── Semester 5 ─────────────
  {
    code: "MATH 501",
    name: "Mathematics V (Discrete Math)",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 5,
    majors: BOTH_MAJORS,
  },
  {
    code: "DMET 501",
    name: "Introduction to Media Engineering",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 5,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["CSEN 202"],
  },
  {
    code: "CSEN 501",
    name: "Data Base I",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 5,
    majors: BOTH_MAJORS,
  },
  {
    code: "CSEN 503",
    name: "Introduction to Communication Networks",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 5,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["CSEN 301"],
  },
  {
    code: "CSEN 605",
    name: "Digital System Design",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 5,
    majors: BOTH_MAJORS,
  },
  // For CSEN major
  {
    code: "CSEN 502",
    name: "Theory of Computation",
    lectureHours: 4,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 5,
    majors: [Major.CS],
    prerequisiteCodes: ["CSEN 202"],
  },
  // For DMET major
  {
    code: "DMET 502",
    name: "Computer Graphics",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 5,
    majors: [Major.DMET],
    prerequisiteCodes: ["CSEN 202", "CSEN 301"],
  },

  // ───────────── Semester 6 ─────────────
  {
    code: "CSEN 601",
    name: "Computer System Architecture",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 6,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["ELCT 201", "CSIS 402"],
  },
  {
    code: "CSEN 602",
    name: "Operating Systems",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 6,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["CSEN 301"],
  },
  {
    code: "MNGT 601",
    name: "Introduction to Management",
    lectureHours: 2,
    tutorialHours: 0,
    labHours: 0,
    recommendedSemester: 6,
    majors: BOTH_MAJORS,
  },
  {
    code: "DMET 602",
    name: "Network and Media lab",
    lectureHours: 2,
    tutorialHours: 0,
    labHours: 2,
    recommendedSemester: 6,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["CSEN 503"],
  },
  // For CSEN major
  {
    code: "CSEN 603",
    name: "Software Engineering",
    lectureHours: 2,
    tutorialHours: 0,
    labHours: 2,
    recommendedSemester: 6,
    majors: [Major.CS],
  },
  {
    code: "CSEN 604",
    name: "Data Bases II",
    lectureHours: 2,
    tutorialHours: 0,
    labHours: 2,
    recommendedSemester: 6,
    majors: [Major.CS],
    prerequisiteCodes: ["CSEN 501"],
  },
  // For DMET major
  {
    code: "DMET 601",
    name: "Web Technologies and Usability",
    lectureHours: 2,
    tutorialHours: 0,
    labHours: 2,
    recommendedSemester: 6,
    majors: [Major.DMET],
    prerequisiteCodes: ["CSEN 202"],
  },
  {
    code: "DMET 603",
    name: "Digital Signal Processing",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 6,
    majors: [Major.DMET],
    prerequisiteCodes: ["COMM 401"],
  },

  // ───────────── Semester 7 ─────────────
  {
    code: "CSEN 701",
    name: "Embedded System Architecture",
    lectureHours: 3,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 7,
    majors: BOTH_MAJORS,
  },
  // For CSEN major
  // NOTE: same code as the semester-5 DMET entry above. The source table lists
  // Computer Graphics under the CSEN major in semester 7 (possibly a typo in the source).
  {
    code: "DMET 502",
    name: "Computer Graphics",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 7,
    majors: [Major.CS],
    prerequisiteCodes: ["CSEN 202", "CSEN 301"],
  },
  {
    code: "CSEN 703",
    name: "Analysis and Design of Algorithms",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 7,
    majors: [Major.CS],
  },
  {
    code: "CSEN 702",
    name: "Microprocessors",
    lectureHours: 3,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 7,
    majors: [Major.CS],
    prerequisiteCodes: ["CSEN 601"],
  },
  {
    code: "CSEN 704",
    name: "Advanced Computer Lab",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 4,
    recommendedSemester: 7,
    majors: [Major.CS],
  },
  // For DMET major
  {
    code: "DMET 702",
    name: "Visualization and Animation",
    lectureHours: 3,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 7,
    majors: [Major.DMET],
    prerequisiteCodes: ["CSEN 202", "CSEN 301", "DMET 502"],
  },
  {
    code: "DMET 703",
    name: "Video and Audio Technology",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 7,
    majors: [Major.DMET],
    prerequisiteCodes: ["DMET 603"],
  },
  {
    code: "DMET 704",
    name: "Multimedia & Networking",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 7,
    majors: [Major.DMET],
    prerequisiteCodes: ["CSEN 503"],
  },
  {
    code: "DMET 706",
    name: "Advanced Media Lab",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 4,
    recommendedSemester: 7,
    majors: [Major.DMET],
  },

  // ───────────── Semester 9 ─────────────
  {
    code: "DMET 901",
    name: "Computer Vision",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 9,
    majors: BOTH_MAJORS,
    prerequisiteCodes: ["DMET 502"],
  },
  // For CSEN major
  {
    code: "CSEN 901",
    name: "Artificial Intelligence",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 9,
    majors: [Major.CS],
    prerequisiteCodes: ["CSEN 301"],
  },
  {
    code: "CSEN 903",
    name: "Advanced Computer Lab",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 4,
    recommendedSemester: 9,
    majors: [Major.CS],
  },
  // For DMET major
  {
    code: "DMET 902",
    name: "Advanced Video Processing",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 9,
    majors: [Major.DMET],
    prerequisiteCodes: ["DMET 603", "DMET 703"],
  },
  {
    code: "DMET 904",
    name: "Advanced Media Lab",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 4,
    recommendedSemester: 9,
    majors: [Major.DMET],
  },

  // ───────────── Semester 10 ─────────────
  {
    code: "HUMA 1001",
    name: "Project Management",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 10,
    majors: BOTH_MAJORS,
    courseType: CourseType.HUMA,
  },
  // For CSEN major
  {
    code: "CSEN 1001",
    name: "Computer and Network Security",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 10,
    majors: [Major.CS],
  },
  {
    code: "CSEN 1002",
    name: "Advanced Computer Lab",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 4,
    recommendedSemester: 10,
    majors: [Major.CS],
  },
  {
    code: "CSEN 1003",
    name: "Compiler",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 10,
    majors: [Major.CS],
    prerequisiteCodes: ["CSEN 502"],
  },
  // For DMET major
  {
    code: "DMET 1001",
    name: "Image Processing",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 10,
    majors: [Major.DMET],
    prerequisiteCodes: ["DMET 603"],
  },
  {
    code: "DMET 1002",
    name: "Advanced Media Lab",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 4,
    recommendedSemester: 10,
    majors: [Major.DMET],
  },
  {
    code: "DMET 1003",
    name: "Audio and Acoustics",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 10,
    majors: [Major.DMET],
    prerequisiteCodes: ["DMET 603", "COMM 401"],
  },

  // ───────────── English courses (usually semesters 1-4) ─────────────
  {
    code: "AS 102",
    name: "English for Academic Pruposes",
    lectureHours: 0,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 1,
    majors: BOTH_MAJORS,
    courseType: CourseType.HUMA,
  },
  {
    code: "SM 101",
    name: "Scientific Methods",
    lectureHours: 0,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 1,
    majors: BOTH_MAJORS,
    courseType: CourseType.HUMA,
  },
  {
    code: "CPS 402",
    name: "Communication and Presentation Skills",
    lectureHours: 0,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 4,
    majors: BOTH_MAJORS,
    courseType: CourseType.HUMA,
  },
  {
    code: "RPW 401",
    name: "Research Paper Writing",
    lectureHours: 0,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 4,
    majors: BOTH_MAJORS,
    courseType: CourseType.HUMA,
  },

  // ───────────── German courses (usually semesters 1-4) ─────────────
  {
    code: "DE 101",
    name: "German 1",
    lectureHours: 0,
    tutorialHours: 4,
    labHours: 0,
    recommendedSemester: 1,
    majors: BOTH_MAJORS,
    courseType: CourseType.HUMA,
  },
  {
    code: "DE 202",
    name: "German 2",
    lectureHours: 0,
    tutorialHours: 4,
    labHours: 0,
    recommendedSemester: 2,
    majors: BOTH_MAJORS,
    courseType: CourseType.HUMA,
  },
  {
    code: "DE 303",
    name: "German 3",
    lectureHours: 0,
    tutorialHours: 4,
    labHours: 0,
    recommendedSemester: 3,
    majors: BOTH_MAJORS,
    courseType: CourseType.HUMA,
  },
  {
    code: "DE 404",
    name: "German 4",
    lectureHours: 0,
    tutorialHours: 4,
    labHours: 0,
    recommendedSemester: 4,
    majors: BOTH_MAJORS,
    courseType: CourseType.HUMA,
  },
].map((course) => ({
  ...course,
  courseType: course.courseType ?? CourseType.CORE, // PLACEHOLDER (keeps explicit HUMA types)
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
const SEMESTER_5_COMMON_COURSES = [
  "MATH 501",
  "CSEN 501",
  "CSEN 503",
  "CSEN 605",
];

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
    courses: ["CSEN 501", "CSEN 503", "CSEN 502", "MATH 501", "CSEN 605"],
  },
  "laila.mahmoud@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.DRAFT,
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
    courses: ["CSEN 501", "CSEN 503", "MATH 501"],
  },
  "tamer.wael@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW,
    courses: ["CSEN 501", "CSEN 503", "CSEN 502", "MATH 501", "CSEN 605"],
  },
  "yara.magdy@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.CHANGE_REQUEST_PENDING,
    courses: ["CSEN 501", "CSEN 502", "MATH 501"],
  },
  "hassan.ibrahim@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.REOPENED,
    courses: ["CSEN 501", "CSEN 503", "MATH 501", "CSEN 605"],
  },
  // Malak (advising) deliberately has NO schedule: not finalized yet.
  // ---- Schedules for the extra advising students (Req 36). Only the workflow
  // status is set here: the blocking step is derived from it in code
  // (utils/blockingStep.js) and statusUpdatedAt is set by the Schedule model.
  "salma.adel@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.PENDING_APPROVAL,
    courses: ["CSEN 501", "CSEN 502", "MATH 501"],
  },
  "mostafa.hany@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.AWAITING_PAYMENT_CHOICE,
    courses: ["CSEN 501", "CSEN 503", "CSEN 502", "MATH 501", "CSEN 605"],
  },
  "nadine.kamal@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.DEFERRED_TO_NEXT_INSTALLMENT,
    courses: SEMESTER_5_COMMON_COURSES,
  },
  "seif.hamdy@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.READY_TO_PROCESS,
    courses: ["CSEN 501", "CSEN 503", "MATH 501"],
  },
  "habiba.ashraf@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.NOT_STARTED,
    courses: [],
  },
  "ali.mansour@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.DEFERRED_TO_NEXT_INSTALLMENT,
    courses: ["CSEN 501", "CSEN 605"],
  },
  "jana.wagdy@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.PROCESSED,
    processedByEmail: "omar.sherif@guc.edu.eg",
    courses: ["MATH 501", "CSEN 503", "CSEN 605"],
  },
  "khaled.fouad@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.CHANGE_REQUEST_PENDING,
    courses: ["CSEN 501", "CSEN 502", "CSEN 503"],
  },
  "hoda.samy@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW,
    courses: ["CSEN 501", "CSEN 502", "MATH 501", "CSEN 605"],
  },
  // Rana (advising, inactive) deliberately has NO schedule.
};

const INSTRUCTORS = [
  {
    fullName: "Dr. Slim Abdennadher",
    email: "slim.abdennadher@guc.edu.eg",
    isActive: true,
  },
  {
    fullName: "Dr. Haythem Ismail",
    email: "haythem.ismail@guc.edu.eg",
    isActive: true,
  },
  {
    fullName: "Dr. Tamer El-Batt",
    email: "tamer.elbatt@guc.edu.eg",
    isActive: true,
  },
  {
    fullName: "Dr. Milad Ghantous",
    email: "milad.ghantous@guc.edu.eg",
    isActive: true,
  },
  {
    fullName: "Dr. Amr El-Mougy",
    email: "amr.elmougy@guc.edu.eg",
    isActive: true,
  },
  {
    fullName: "Dr. Maggie Mashaly",
    email: "maggie.mashaly@guc.edu.eg",
    isActive: true,
  },
  {
    fullName: "Dr. Mervat Abu-Elkheir",
    email: "mervat.abuelkheir@guc.edu.eg",
    isActive: true,
  },
  {
    fullName: "Dr. Mohamed Mostafa",
    email: "mohamed.mostafa@guc.edu.eg",
    isActive: true,
  },
  {
    fullName: "Dr. Nourhan Ehab",
    email: "nourhan.ehab@guc.edu.eg",
    isActive: true,
  },
  {
    fullName: "Dr. Ahmed Hassan",
    email: "ahmed.hassan@guc.edu.eg",
    isActive: true,
  },
];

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
  INSTRUCTORS,
};
