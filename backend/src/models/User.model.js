const { mongoose, embedded, values } = require("./modelUtils");

// SchemaPlan.md section 3.1: users.
const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true, select: false },
    fullName: { type: String, required: true, trim: true },
    role: { type: String, enum: values("Role"), required: true },
    isActive: { type: Boolean, default: true },
    studentProfile: embedded.StudentProfile,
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
