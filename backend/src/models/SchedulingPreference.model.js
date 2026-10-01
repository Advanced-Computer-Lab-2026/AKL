/**
 * @file SchedulingPreference.model.js
 * @description Mongoose model for SchedulingPreference entities, storing student preferences for their course schedules.
 */

const { mongoose, embedded, ref } = require("./modelUtils");

// SchemaPlan.md section 3.4: schedulingPreferences.
/**
 * Mongoose schema for SchedulingPreference entities.
 * @type {mongoose.Schema}
 */
const schedulingPreferenceSchema = new mongoose.Schema(
  {
    /**
     * Reference to the User (student) providing the preferences.
     * @type {mongoose.Types.ObjectId}
     */
    student: ref("User", true),
    /**
     * Reference to the AcademicTerm for which preferences are being submitted.
     * @type {mongoose.Types.ObjectId}
     */
    term: ref("AcademicTerm", true),
    /**
     * List of specific preference items (e.g., preferred days or time ranges).
     * @type {embedded.PreferenceItem[]}
     */
    items: { type: [embedded.PreferenceItem], default: [] },
    /**
     * Additional notes provided by the student.
     * @type {String}
     */
    note: String,
    /**
     * The timestamp when the preferences were submitted.
     * @type {Date}
     */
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
