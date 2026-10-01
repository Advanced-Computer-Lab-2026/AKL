const { mongoose } = require("./modelUtils");

// SchemaPlan.md section 3.2: instructors.
const instructorSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    email: String,
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

instructorSchema.index({ fullName: 1 });

module.exports = mongoose.model("Instructor", instructorSchema, "instructors");
