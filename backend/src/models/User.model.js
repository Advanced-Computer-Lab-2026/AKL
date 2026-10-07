/**
 * @file User.model.js
 * @description Mongoose model for User entities, handling both student and advisor profiles.
 */

const { mongoose, embedded, values } = require("./modelUtils");
const { Role, StudentType } = require("./enums");
const {
  isEmailAllowedForRole,
  requiredDomainForRole,
} = require("../utils/emailDomain");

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

/**
 * Cross-field rules from SchemaPlan.md section 3.1 that a single field validator
 * can't express. Runs on every save, so seed scripts and future code can't
 * create users that would break login or the advising rules.
 */
userSchema.pre("validate", function validateRoleRules() {
  if (this.email && this.role && !isEmailAllowedForRole(this.email, this.role)) {
    this.invalidate(
      "email",
      `${this.role} accounts must use an @${requiredDomainForRole(this.role)} email`,
    );
  }

  const isStudent = this.role === Role.STUDENT;
  const profile = this.studentProfile;

  if (isStudent && !profile) {
    this.invalidate("studentProfile", "studentProfile is required for students");
  }
  if (!isStudent && profile) {
    this.invalidate("studentProfile", "Only students can have a studentProfile");
  }
  if (this.role === Role.ADVISOR && !this.advisorProfile) {
    this.invalidate("advisorProfile", "advisorProfile is required for advisors");
  }
  if (this.role !== Role.ADVISOR && this.advisorProfile) {
    this.invalidate("advisorProfile", "Only advisors can have an advisorProfile");
  }

  if (!isStudent || !profile) return;

  if (profile.studentType === StudentType.ADVISING && !profile.advisingReason) {
    this.invalidate(
      "studentProfile.advisingReason",
      "advisingReason is required for advising students",
    );
  }
  if (profile.studentType === StudentType.NORMAL) {
    if (profile.advisingReason) {
      this.invalidate(
        "studentProfile.advisingReason",
        "Normal students cannot have an advisingReason",
      );
    }
    if (profile.advisorHistory?.length) {
      this.invalidate(
        "studentProfile.advisorHistory",
        "Normal students cannot have advisors",
      );
    }
  }
});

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
