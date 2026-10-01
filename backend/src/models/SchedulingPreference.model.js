const { mongoose, embedded, ref } = require("./modelUtils");

// SchemaPlan.md section 3.4: schedulingPreferences.
const schedulingPreferenceSchema = new mongoose.Schema(
  {
    student: ref("User", true),
    term: ref("AcademicTerm", true),
    items: { type: [embedded.PreferenceItem], default: [] },
    note: String,
    submittedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

schedulingPreferenceSchema.index({ student: 1, term: 1 }, { unique: true });

module.exports = mongoose.model(
  "SchedulingPreference",
  schedulingPreferenceSchema,
  "schedulingPreferences",
);
