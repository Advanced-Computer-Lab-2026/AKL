/**
 * @file User.model.js
 * @description Mongoose model for User entities, handling both student and advisor profiles.
 */

const { mongoose, embedded, values } = require("./modelUtils");

// SchemaPlan.md section 3.1: users.
/**
 * Mongoose schema for User entities.
 * @type {mongoose.Schema}
 */
const userSchema = new mongoose.Schema(
  {
    /**
     * Unique email address of the user.
     * @type {String}
     */
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    /**
     * Hashed version of the user's password.
     * @type {String}
     */
    passwordHash: { type: String, required: true, select: false },
    /**
     * Full name of the user.
     * @type {String}
     */
    fullName: { type: String, required: true, trim: true },
    /**
     * User role within the system (e.g., STUDENT, ADVISOR).
     * @type {String}
     */
    role: { type: String, enum: values("Role"), required: true },
    /**
     * Whether the user account is currently active.
     * @type {Boolean}
     */
    isActive: { type: Boolean, default: true },
    /**
     * Profile information if the user is a student.
     * @type {embedded.StudentProfile}
     */
    studentProfile: embedded.StudentProfile,
    /**
     * Profile information if the user is an advisor.
     * @type {embedded.AdvisorProfile}
     */
    advisorProfile: embedded.AdvisorProfile,
  },
  { timestamps: true },
);

userSchema.index(
  { "studentProfile.studentId": 1 },
  { unique: true, sparse: true },
);
userSchema.index({
  fullName: "text",
  email: "text",
  "studentProfile.studentId": "text",
});
userSchema.index({ role: 1, isActive: 1 });
userSchema.index({
  "studentProfile.studentType": 1,
  "studentProfile.major": 1,
  "studentProfile.currentSemester": 1,
});
userSchema.index({ "studentProfile.academicStanding": 1 });
userSchema.index({
  "studentProfile.advisorHistory.advisor": 1,
  "studentProfile.advisorHistory.endedAt": 1,
});
userSchema.index({ "advisorProfile.advisingStatus": 1 });

module.exports = mongoose.model("User", userSchema, "users");
