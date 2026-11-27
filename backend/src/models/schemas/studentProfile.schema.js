/**
 * @file studentProfile.schema.js
 * @description Embedded schema for StudentProfile, containing academic details for a student.
 */

const { Schema, values } = require("./schemaUtils");
const AdvisorAssignment = require("./advisorAssignment.schema");
const BachelorProject = require("./bachelorProject.schema");

// SchemaPlan.md embedded type: StudentProfile.
/**
 * Mongoose schema for StudentProfile.
 * @type {mongoose.Schema}
 */
module.exports = new Schema({
  /**
   * Unique student identification number.
   * @type {String}
   */
  studentId: { type: String, required: true, match: /^\d{2}-\d{4,5}$/ },
  /**
   * Type of student (e.g., NORMAL, ADVISING).
   * @type {String}
   */
  studentType: { type: String, enum: values("StudentType"), required: true },
  /**
     * Faculty the student belongs to.
     * @type {String}
     */
  faculty: { type: String, enum: values("Faculty"), default: "MET" },
  /**
   * The student's major.
   * @type {String}
   */
  major: { type: String, enum: values("Major"), required: true },
  /**
   * The current semester the student is in.
   * @type {Number}
   */
  currentSemester: { type: Number, required: true, min: 1, max: 10 },
  /**
   * Academic standing of the student (e.g., PROBATION, GOOD_ACADEMIC_STANDING).
   * @type {String}
   */
  academicStanding: {
    type: String,
    enum: values("AcademicStanding"),
    required: true,
  },
  /**
   * Grade Point Average of the student.
   * @type {Number}
   */
  gpa: { type: Number, min: 0.7, max: 5 },
  /**
   * Total credit hours completed by the student.
   * @type {Number}
   */
  completedCreditHours: { type: Number, min: 0, default: 0 },
  /**
   * The student's study group (e.g. "T5").
   * @type {String}
   */
  studyGroup: { type: String, required: true, trim: true },
  /**
   * Why the student is in the advising track. Required for ADVISING students,
   * absent for NORMAL students (enforced in User.model.js).
   * @type {String}
   */
  advisingReason: { type: String, enum: values("AdvisingReason") },
  /**
   * The bachelor project and the term it is taken in (Req 60, SchemaPlan.md section 7.2);
   * absent when the student has none.
   * @type {BachelorProject}
   */
  bachelorProject: { type: BachelorProject },
  /**
   * History of advisors assigned to the student.
   * @type {AdvisorAssignment[]}
   */
  advisorHistory: { type: [AdvisorAssignment], default: [] },
  /**
   * Count of consecutive semesters the advising student has remained on probation (Req 118).
   * @type {Number}
   */
  consecutiveProbationSemesters: { type: Number, min: 0, default: 0 },
  /**
   * Last AcademicTerm evaluated for consecutive probation progression (Req 118).
   * @type {mongoose.Types.ObjectId|null}
   */
  lastProbationEvaluatedTerm: {
    type: Schema.Types.ObjectId,
    ref: "AcademicTerm",
    default: null,
  },
  /**
   * Last AcademicTerm for which a 2-consecutive-semester probation warning email was sent (Req 118).
   * @type {mongoose.Types.ObjectId|null}
   */
  lastProbationWarningTerm: {
    type: Schema.Types.ObjectId,
    ref: "AcademicTerm",
    default: null,
  },
  /**
   * Consecutive days the student has successfully logged into the website.
   * @type {Number}
   */
  loginStreak: { type: Number, min: 0, default: 0 },
  /**
   * Calendar date ("YYYY-MM-DD") in the university timezone of the last counted login.
   * @type {String|null}
   */
  lastLoginDate: { type: String, default: null },
});
