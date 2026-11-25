/**
 * @file GraduationPlan.model.js
 * @description An advisor's plan for an advising student's final year: every
 * remaining course assigned to one of the three terms after the term in
 * progress (Reqs 103-107, 113). A draft is private to the student's current
 * advisor, who also takes over a previous advisor's draft. A rejected plan is a DRAFT again with decision.outcome REJECTED.
 */

const { mongoose, values, ref } = require("./modelUtils");

const graduationPlanSchema = new mongoose.Schema(
  {
    student: ref("User", true),
    /** The advisor who created the plan. While it is a DRAFT, only the student's current advisor sees it. */
    createdBy: ref("User", true),
    /**
     * Each assigned remaining course and its plan term. The academic year is
     * e.g. "2026-2027"; the term may not exist as an AcademicTerm yet.
     */
    assignments: {
      type: [
        new mongoose.Schema(
          {
            course: ref("Course", true),
            season: { type: String, enum: values("Season"), required: true },
            academicYear: { type: String, required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    /** Academic years whose Summer the advisor added to the plan. */
    summers: { type: [String], default: [] },
    /** Winter or Spring terms the advisor added after semester 10. */
    extraTerms: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: values("GraduationPlanStatus"), required: true, default: "DRAFT" },
    submittedAt: Date,
    /** The advisor who submitted it (Req 110): the student's advisor at the time, who may not be its creator. */
    submittedBy: ref("User"),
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
graduationPlanSchema.index({ status: 1, submittedAt: -1 });

module.exports = mongoose.model("GraduationPlan", graduationPlanSchema, "graduationPlans");
