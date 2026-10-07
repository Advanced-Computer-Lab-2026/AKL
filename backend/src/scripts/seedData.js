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
  Major,
  Role,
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
];

module.exports = { SEED_DATE, STAFF, ADVISORS, STUDENTS };
