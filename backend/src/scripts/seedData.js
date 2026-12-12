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
    streak: { days: 2, daysAgo: 0 },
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
    streak: { days: 12, daysAgo: 0 },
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
    advisorEmail: "nada.fawzy@guc.edu.eg",
    streak: { days: 9, daysAgo: 0 },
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
    streak: { days: 0 },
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
    streak: { days: 15, daysAgo: 0 },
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
    streak: { days: 5, daysAgo: 0 },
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
    streak: { days: 1, daysAgo: 0 },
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
    streak: { days: 3, daysAgo: 0 },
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
    streak: { days: 7, daysAgo: 0 },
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
    streak: { days: 0 },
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
    streak: { days: 4, daysAgo: 4 },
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
    streak: { days: 4, daysAgo: 0 },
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
    streak: { days: 6, daysAgo: 0 },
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
    streak: { days: 3, daysAgo: 0 },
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
    streak: { days: 5, daysAgo: 1 },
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
    streak: { days: 0 },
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
    streak: { days: 2, daysAgo: 0 },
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
    streak: { days: 7, daysAgo: 1 },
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
    streak: { days: 1, daysAgo: 0 },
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
    streak: { days: 4, daysAgo: 0 },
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
    streak: { days: 0 },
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
    streak: { days: 10, daysAgo: 0 },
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
    streak: { days: 3, daysAgo: 1 },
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
    streak: { days: 8, daysAgo: 0 },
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
    streak: { days: 0 },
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
    streak: { days: 14, daysAgo: 0 },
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
  // ---- Senior-year advising students (semester 9 and 10), for graduation plans (Reqs 103-115). ----
  // Their records are written by seedStudentRecords.js (SENIOR_OUTCOMES) and their processed
  // schedules are in MOCK_SCHEDULES. What each has left over for the next term is described there.
  // Semester 9 and up is what the graduation plan lists. Course seasons are NOT changed for them.
  {
    fullName: "Ahmed Tawfik",
    email: "ahmed.tawfik@student.guc.edu.eg",
    advisorEmail: "nada.fawzy@guc.edu.eg",
    streak: { days: 21, daysAgo: 0 },
    studentProfile: {
      studentId: "56-50101",
      studentType: StudentType.ADVISING,
      major: Major.CS,
      currentSemester: 10,
      studyGroup: "T23",
      gpa: 2.4,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      advisingReason: AdvisingReason.TRANSFER,
    },
  },
  {
    fullName: "Yasmin Hosny",
    email: "yasmin.hosny@student.guc.edu.eg",
    advisorEmail: "omar.sherif@guc.edu.eg",
    streak: { days: 5, daysAgo: 0 },
    studentProfile: {
      studentId: "56-50102",
      studentType: StudentType.ADVISING,
      major: Major.CS,
      currentSemester: 10,
      studyGroup: "T24",
      gpa: 2.9,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      advisingReason: AdvisingReason.UNDECLARED_MAJOR,
    },
  },
  {
    fullName: "Tarek El-Sayed",
    email: "tarek.elsayed@student.guc.edu.eg",
    advisorEmail: "nada.fawzy@guc.edu.eg",
    streak: { days: 2, daysAgo: 0 },
    studentProfile: {
      studentId: "57-50103",
      studentType: StudentType.ADVISING,
      major: Major.CS,
      currentSemester: 9,
      studyGroup: "T25",
      gpa: 3.8,
      academicStanding: AcademicStanding.PROBATION,
      advisingReason: AdvisingReason.PROBATION,
    },
  },
  {
    fullName: "Nermine Salah",
    email: "nermine.salah@student.guc.edu.eg",
    advisorEmail: "omar.sherif@guc.edu.eg",
    streak: { days: 11, daysAgo: 0 },
    studentProfile: {
      studentId: "56-50104",
      studentType: StudentType.ADVISING,
      major: Major.DMET,
      currentSemester: 10,
      studyGroup: "D12",
      gpa: 3.1,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      advisingReason: AdvisingReason.FAILED_COURSES,
    },
  },
  {
    fullName: "Lina Farouk",
    email: "lina.farouk@student.guc.edu.eg",
    advisorEmail: "nada.fawzy@guc.edu.eg",
    streak: { days: 7, daysAgo: 0 },
    studentProfile: {
      studentId: "56-50105",
      studentType: StudentType.ADVISING,
      major: Major.DMET,
      currentSemester: 10,
      studyGroup: "D13",
      gpa: 2.2,
      academicStanding: AcademicStanding.GOOD_ACADEMIC_STANDING,
      advisingReason: AdvisingReason.UNATTENDED_COURSES,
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
const CSEN_MAJOR = [Major.CS];
const DMET_MAJOR = [Major.DMET];

const MOCK_COURSES = [
  // 1st Semester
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
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 1,
    majors: BOTH_MAJORS,
  },
  {
    code: "CHEM 102",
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
    code: "CDPT 201",
    name: "Production Technology",
    lectureHours: 1,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 1,
    majors: BOTH_MAJORS,
  },

  // 2nd Semester
  {
    code: "MATH 203",
    name: "Mathematics II",
    lectureHours: 4,
    tutorialHours: 4,
    labHours: 0,
    recommendedSemester: 2,
    majors: BOTH_MAJORS,
  },
  {
    code: "PHYS 202",
    name: "Physics II",
    lectureHours: 3,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 2,
    majors: BOTH_MAJORS,
  },
  {
    code: "CSEN 202",
    name: "Introduction to Computer Programming",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 2,
    majors: BOTH_MAJORS,
  },
  {
    code: "ENGD 201",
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

  // 3rd Semester
  {
    code: "MATH 301",
    name: "Mathematics III",
    lectureHours: 4,
    tutorialHours: 4,
    labHours: 0,
    recommendedSemester: 3,
    majors: BOTH_MAJORS,
  },
  {
    code: "PHYSP 301",
    name: "Physics III (p)",
    lectureHours: 0,
    tutorialHours: 2,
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
  },

  // 4th Semester
  {
    code: "MATH 401",
    name: "Mathematics IV Probability and Statistics",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 4,
    majors: BOTH_MAJORS,
  },
  {
    code: "CSEN 401",
    name: "Concepts of Programming Languages",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 4,
    majors: BOTH_MAJORS,
  },
  {
    code: "CSEN 402",
    name: "Computer Organization and System Programming",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 4,
    majors: BOTH_MAJORS,
  },
  {
    code: "CSEN 403",
    name: "Computer Programming Lab",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 2,
    recommendedSemester: 4,
    majors: BOTH_MAJORS,
  },
  {
    code: "ELCT 401",
    name: "Electric Circuits II",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 4,
    majors: BOTH_MAJORS,
  },
  {
    code: "COMM 401",
    name: "Signal and System Theory",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 4,
    majors: BOTH_MAJORS,
  },

  // 5th Semester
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
    majors: DMET_MAJOR,
  },
  {
    code: "CSEN 501",
    name: "Data Base I",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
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
  },
  {
    code: "CSEN 505",
    name: "Digital System Design",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 5,
    majors: BOTH_MAJORS,
  },
  {
    code: "CSEN 502",
    name: "Theory of Computation",
    lectureHours: 4,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 5,
    majors: CSEN_MAJOR,
  },
  {
    code: "DMET 502",
    name: "Computer Graphics",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 5,
    majors: DMET_MAJOR,
  },

  // 6th Semester
  {
    code: "CSEN 601",
    name: "Computer System Architecture",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 6,
    majors: BOTH_MAJORS,
  },
  {
    code: "CSEN 602",
    name: "Operating Systems",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 6,
    majors: BOTH_MAJORS,
  },
  {
    code: "MNGT 601",
    name: "Introduction to Management",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 6,
    majors: BOTH_MAJORS,
  },
  {
    code: "DMET 602",
    name: "Network and Media lab",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 4,
    recommendedSemester: 6,
    majors: DMET_MAJOR,
  },
  {
    code: "CSEN 603",
    name: "Software Engineering",
    lectureHours: 2,
    tutorialHours: 0,
    labHours: 2,
    recommendedSemester: 6,
    majors: CSEN_MAJOR,
  },
  {
    code: "CSEN 604",
    name: "Data Bases II",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 6,
    majors: CSEN_MAJOR,
  },
  {
    code: "DMET 601",
    name: "Web Technologies and Usability",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 6,
    majors: DMET_MAJOR,
  },
  {
    code: "DMET 603",
    name: "Digital Signal Processing",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 6,
    majors: DMET_MAJOR,
  },

  // 7th Semester
  {
    code: "CSEN 701",
    name: "Embedded System Architecture",
    lectureHours: 3,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 7,
    majors: BOTH_MAJORS,
  },
  {
    code: "CSEN 702",
    name: "Computer Graphics",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 7,
    majors: CSEN_MAJOR,
  },
  {
    code: "CSEN 703",
    name: "Analysis and Design of Algorithms",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 7,
    majors: CSEN_MAJOR,
  },
  {
    code: "CSEN 704",
    name: "Microprocessors",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 7,
    majors: CSEN_MAJOR,
  },
  {
    code: "CSEN 705",
    name: "Advanced Computer Lab",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 4,
    recommendedSemester: 7,
    majors: CSEN_MAJOR,
  },
  {
    code: "DMET 701",
    name: "Visualization and Animation",
    lectureHours: 3,
    tutorialHours: 2,
    labHours: 2,
    recommendedSemester: 7,
    majors: DMET_MAJOR,
  },
  {
    code: "DMET 703",
    name: "Video and Audio Technology",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 7,
    majors: DMET_MAJOR,
  },
  {
    code: "DMET 704",
    name: "Multimedia & Networking",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 7,
    majors: DMET_MAJOR,
  },
  {
    code: "DMET 705",
    name: "Advanced Media Lab",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 4,
    recommendedSemester: 7,
    majors: DMET_MAJOR,
  },

  // 8th Semester (Internship / Capstone / Electives)
  {
    code: "CSEN 8001",
    name: "Graduation Project I",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 6,
    recommendedSemester: 8,
    majors: CSEN_MAJOR,
  },
  {
    code: "CSEN 8002",
    name: "Graduation Project II",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 6,
    recommendedSemester: 8,
    majors: CSEN_MAJOR,
  },
  {
    code: "CSEN 8123",
    name: "Elective I",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 8,
    majors: CSEN_MAJOR,
  },
  {
    code: "CSEN 8456",
    name: "Elective II",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 8,
    majors: CSEN_MAJOR,
  },
  {
    code: "DMET 8001",
    name: "Graduation Project I",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 6,
    recommendedSemester: 8,
    majors: DMET_MAJOR,
  },
  {
    code: "DMET 8002",
    name: "Graduation Project II",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 6,
    recommendedSemester: 8,
    majors: DMET_MAJOR,
  },
  {
    code: "DMET 8789",
    name: "Elective I",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 8,
    majors: DMET_MAJOR,
  },
  {
    code: "DMET 8214",
    name: "Elective II",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 8,
    majors: DMET_MAJOR,
  },

  // 9th Semester
  {
    code: "DMET 901",
    name: "Computer Vision",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 9,
    majors: DMET_MAJOR,
  },
  {
    code: "CSEN 901",
    name: "Artificial Intelligence",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 9,
    majors: CSEN_MAJOR,
  },
  {
    code: "CSEN 903",
    name: "Advanced Computer Lab",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 4,
    recommendedSemester: 9,
    majors: CSEN_MAJOR,
  },
  {
    code: "CSEN 4015",
    name: "Elective I",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 9,
    majors: CSEN_MAJOR,
  },
  {
    code: "CSEN 8234",
    name: "Elective II",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 9,
    majors: CSEN_MAJOR,
  },
  {
    code: "DMET 902",
    name: "Advanced Video Processing",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 9,
    majors: DMET_MAJOR,
  },
  {
    code: "DMET 904",
    name: "Advanced Media Lab",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 4,
    recommendedSemester: 9,
    majors: DMET_MAJOR,
  },
  {
    code: "DMET 5912",
    name: "Elective I",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 9,
    majors: DMET_MAJOR,
  },
  {
    code: "DMET 3421",
    name: "Elective II",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 9,
    majors: DMET_MAJOR,
  },

  // 10th Semester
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
  {
    code: "CSEN 7152",
    name: "Seminar",
    lectureHours: 2,
    tutorialHours: 0,
    labHours: 0,
    recommendedSemester: 10,
    majors: CSEN_MAJOR,
  },
  {
    code: "DMET 8491",
    name: "Seminar",
    lectureHours: 2,
    tutorialHours: 0,
    labHours: 0,
    recommendedSemester: 10,
    majors: DMET_MAJOR,
  },
  {
    code: "CSEN 1001",
    name: "Computer and Network Security",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 10,
    majors: CSEN_MAJOR,
  },
  {
    code: "CSEN 1002",
    name: "Advanced Computer Lab",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 4,
    recommendedSemester: 10,
    majors: CSEN_MAJOR,
  },
  {
    code: "CSEN 1003",
    name: "Compiler",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 10,
    majors: CSEN_MAJOR,
  },
  {
    code: "CSEN 6723",
    name: "Elective I",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 10,
    majors: CSEN_MAJOR,
  },
  {
    code: "CSEN 9045",
    name: "Elective II",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 10,
    majors: CSEN_MAJOR,
  },
  {
    code: "DMET 1001",
    name: "Image Processing",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 10,
    majors: DMET_MAJOR,
  },
  {
    code: "DMET 1002",
    name: "Advanced Media Lab",
    lectureHours: 0,
    tutorialHours: 0,
    labHours: 4,
    recommendedSemester: 10,
    majors: DMET_MAJOR,
  },
  {
    code: "DMET 1003",
    name: "Audio and Acoustics",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 10,
    majors: DMET_MAJOR,
  },
  {
    code: "DMET 3182",
    name: "Elective I",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 10,
    majors: DMET_MAJOR,
  },
  {
    code: "DMET 6534",
    name: "Elective II",
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 10,
    majors: DMET_MAJOR,
  },

  // English Courses
  {
    code: "AS 102",
    name: "English for Academic Purposes",
    lectureHours: 0,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 1,
    majors: BOTH_MAJORS,
  },
  {
    code: "SM 101",
    name: "Scientific Methods",
    lectureHours: 0,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 2,
    majors: BOTH_MAJORS,
  },
  {
    code: "CPS 402",
    name: "Communication and Presentation Skills",
    lectureHours: 0,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 3,
    majors: BOTH_MAJORS,
  },
  {
    code: "RPW 401",
    name: "Research Paper Writing",
    lectureHours: 0,
    tutorialHours: 2,
    labHours: 0,
    recommendedSemester: 4,
    majors: BOTH_MAJORS,
  },

  // German Courses
  {
    code: "DE 101",
    name: "German 1",
    lectureHours: 0,
    tutorialHours: 4,
    labHours: 0,
    recommendedSemester: 1,
    majors: BOTH_MAJORS,
  },
  {
    code: "DE 202",
    name: "German 2",
    lectureHours: 0,
    tutorialHours: 4,
    labHours: 0,
    recommendedSemester: 2,
    majors: BOTH_MAJORS,
  },
  {
    code: "DE 303",
    name: "German 3",
    lectureHours: 0,
    tutorialHours: 4,
    labHours: 0,
    recommendedSemester: 3,
    majors: BOTH_MAJORS,
  },
  {
    code: "DE 404",
    name: "German 4",
    lectureHours: 0,
    tutorialHours: 4,
    labHours: 0,
    recommendedSemester: 4,
    majors: BOTH_MAJORS,
  },
].map((course) => ({
  ...course,
  courseType: course.courseType ?? CourseType.CORE, // PLACEHOLDER (keeps explicit HUMA types)
  // PLACEHOLDER: the curriculum has no season data; odd semesters Winter, even Spring
  offeringSeasons: [
    course.recommendedSemester % 2 === 0 ? Season.SPRING : Season.WINTER,
  ],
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
  "CSEN 505",
];

/**
 * Mock slot groups (Req 33) for the mock offerings: ONE slot per type per course,
 * as ScheduleEntry allows (lectureSlot / tutorialSlot / labSlot). Which types a
 * course has comes from the curriculum sheet:
 * - lecture + tutorial + lab: CSEN 301, CSEN 501, ELCT 301
 * - lecture + tutorial only:  CSEN 502, CSEN 503, CSEN 505, MATH 301, MATH 501, PHYST 301
 * - lab only:                 PHYSP 301
 * Days, times and rooms are PLACEHOLDERS on GUC-style periods, Saturday to
 * Thursday. Every student of a semester shares these slots, so within each
 * semester no two slots overlap (no student ever has a clash).
 */
const PERIOD_1 = { startTime: "08:15", endTime: "09:45" };
const PERIOD_2 = { startTime: "10:00", endTime: "11:30" };
const PERIOD_3 = { startTime: "11:45", endTime: "13:15" };

/** Senior-year courses (semesters 9 and 10) that the graduation-plan test students are registered in. */
const CS_SEMESTER_9_COURSES = ["CSEN 4015", "CSEN 8234", "CSEN 901", "CSEN 903"];
const CS_SEMESTER_10_COURSES = ["CSEN 1001", "CSEN 1002", "CSEN 1003", "CSEN 6723", "CSEN 7152", "CSEN 9045"];
const DMET_SEMESTER_10_COURSES = ["DMET 1001", "DMET 1002", "DMET 1003", "DMET 3182", "DMET 6534", "DMET 8491"];

const SLOT_DAYS = ["SATURDAY", "SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY"];

/**
 * One slot per type each course has (from its lecture / tutorial / lab hours), for a list of at most six
 * courses that one student takes together: lectures in period 1, tutorials in period 2 and labs in
 * period 3, each course on its own day, so nothing can clash.
 *
 * @param {string[]} codes - Codes of MOCK_COURSES.
 * @returns {Object<string, Object>} Slots by course code, in the MOCK_SLOTS format.
 */
const seniorSlots = (codes) =>
  Object.fromEntries(
    codes.map((code, i) => {
      const course = MOCK_COURSES.find((candidate) => candidate.code === code);
      return [
        code,
        {
          ...(course.lectureHours > 0 && {
            [SlotType.LECTURE]: { day: SLOT_DAYS[i], ...PERIOD_1, room: `H${20 + i}` },
          }),
          ...(course.tutorialHours > 0 && {
            [SlotType.TUTORIAL]: { day: SLOT_DAYS[(i + 1) % SLOT_DAYS.length], ...PERIOD_2, room: `C7.4${i}1` },
          }),
          ...(course.labHours > 0 && {
            [SlotType.LAB]: { day: SLOT_DAYS[i], ...PERIOD_3, room: `C7.0${i + 4}` },
          }),
        },
      ];
    }),
  );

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
  "CSEN 505": {
    [SlotType.LECTURE]: { day: "SUNDAY", ...PERIOD_3, room: "H12" },
    [SlotType.TUTORIAL]: { day: "WEDNESDAY", ...PERIOD_1, room: "C7.304" },
  },
  "MATH 501": {
    [SlotType.LECTURE]: { day: "TUESDAY", ...PERIOD_1, room: "H1" },
    [SlotType.TUTORIAL]: { day: "WEDNESDAY", ...PERIOD_2, room: "C3.204" },
  },
  // Semesters 9 and 10, for the graduation-plan test students (see MOCK_SCHEDULES).
  ...seniorSlots(CS_SEMESTER_9_COURSES),
  ...seniorSlots(CS_SEMESTER_10_COURSES),
  ...seniorSlots(DMET_SEMESTER_10_COURSES),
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
 * - Sara (normal): STANDARD, SCHEDULE_ASSIGNED, 5 courses, 29 credit hours.
 * - Youssef (advising): ADVISING, PROCESSED by his advisor, 5 courses, 22 credit hours.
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
    courses: ["CSEN 501", "CSEN 503", "CSEN 502", "MATH 501", "CSEN 505"],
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
    courses: ["CSEN 501", "CSEN 503", "CSEN 502", "MATH 501", "CSEN 505"],
  },
  "yara.magdy@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.CHANGE_REQUEST_PENDING,
    courses: ["CSEN 501", "CSEN 502", "MATH 501"],
  },
  "hassan.ibrahim@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.REOPENED,
    courses: ["CSEN 501", "CSEN 503", "MATH 501", "CSEN 505"],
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
    courses: ["CSEN 501", "CSEN 503", "CSEN 502", "MATH 501", "CSEN 505"],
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
    courses: ["CSEN 501", "CSEN 505"],
  },
  "jana.wagdy@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.PROCESSED,
    processedByEmail: "omar.sherif@guc.edu.eg",
    courses: ["MATH 501", "CSEN 503", "CSEN 505"],
  },
  "khaled.fouad@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.CHANGE_REQUEST_PENDING,
    courses: ["CSEN 501", "CSEN 502", "CSEN 503"],
  },
  "hoda.samy@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW,
    courses: ["CSEN 501", "CSEN 502", "MATH 501", "CSEN 505"],
  },
  // Rana (advising, inactive) deliberately has NO schedule.
  // ---- Senior-year students for graduation plans (Reqs 103-115). Each is PROCESSED, so the courses are
  // their registered ones and are not "remaining". Every schedule is within the student's hour allowance
  // (24 from semester 8, 18 on probation) and has no clash (seniorSlots). What is left over for the
  // next term is what the graduation plan has to place.
  // Ahmed (CS, 10): 18h now; left: CSEN 9045 + HUMA 1001 = 8h.
  "ahmed.tawfik@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.PROCESSED,
    processedByEmail: "nada.fawzy@guc.edu.eg",
    courses: CS_SEMESTER_10_COURSES.slice(0, 5),
  },
  // Yasmin (CS, 10): 22h now; left: HUMA 1001 and the failed CSEN 502 (one failed course, for the exit exam).
  "yasmin.hosny@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.PROCESSED,
    processedByEmail: "omar.sherif@guc.edu.eg",
    courses: CS_SEMESTER_10_COURSES,
  },
  // Tarek (CS, 9, probation): 16h now of his 18h; all of semester 10 (26h) is left, far over his limit.
  "tarek.elsayed@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.PROCESSED,
    processedByEmail: "nada.fawzy@guc.edu.eg",
    courses: CS_SEMESTER_9_COURSES,
  },
  // Nermine (DMET, 10): 22h now; left: HUMA 1001 and three failed semester 5 courses (too many for an exit exam).
  "nermine.salah@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.PROCESSED,
    processedByEmail: "omar.sherif@guc.edu.eg",
    courses: DMET_SEMESTER_10_COURSES,
  },
  // Lina (DMET, 10): 20h now; left: DMET 8491, HUMA 1001 and the unattended DMET 601 = 10h.
  "lina.farouk@student.guc.edu.eg": {
    scheduleType: ScheduleType.ADVISING,
    workflowStatus: AdvisingWorkflowStatus.PROCESSED,
    processedByEmail: "nada.fawzy@guc.edu.eg",
    courses: DMET_SEMESTER_10_COURSES.slice(0, 5),
  },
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
