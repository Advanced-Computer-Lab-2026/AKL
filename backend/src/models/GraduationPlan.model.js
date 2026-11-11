/**
 * @file GraduationPlan.model.js
 * @description An advisor's plan for an advising student's LAST term: every
 * remaining course placed in the single next term, after which the student
 * graduates (Reqs 103-107, 113). A draft is private to the advisor who created it.
 */

const { mongoose, values, ref } = require("./modelUtils");

const graduationPlanSchema = new mongoose.Schema(
  {
    student: ref("User", true),
    /** The advisor who created the plan; the only one who sees it while it is a DRAFT. */
    createdBy: ref("User", true),
    /** The next term after the one in progress when the plan was created. */
    targetSeason: { type: String, enum: values("Season"), required: true },
    /** e.g. "2026-2027". The term itself may not exist as an AcademicTerm yet. */
    targetAcademicYear: { type: String, required: true },
    /** The courses placed in the target term. */
    courses: { type: [ref("Course")], default: [] },
    status: { type: String, enum: values("GraduationPlanStatus"), required: true, default: "DRAFT" },
    submittedAt: Date,
    /** The coordinator's latest decision (Req 113); a rejection also sets status back to DRAFT. */
    decision: {
      outcome: { type: String, enum: ["ACCEPTED", "REJECTED"] },
      note: { type: String, trim: true, maxlength: 1000 },
      decidedBy: ref("User"),
      decidedAt: Date,
    },
  },
  { timestamps: true },
);

graduationPlanSchema.index({ student: 1, status: 1 });
graduationPlanSchema.index({ createdBy: 1, status: 1 });

module.exports = mongoose.model("GraduationPlan", graduationPlanSchema, "graduationPlans");
