/**
 * @file GraduationPlanSubmission.model.js
 * @description One submission of a graduation plan to the coordinator (Reqs 107,
 * 110-113): a snapshot of the plan's assignments when it was submitted, and the
 * coordinator's decision on it. A student's plan can be submitted several
 * times (each rejection returns it to the advisor as a draft), and every
 * submission stays visible to the coordinator.
 */

const { mongoose, values, ref } = require("./modelUtils");

const graduationPlanSubmissionSchema = new mongoose.Schema(
  {
    /** The advisor's working plan this was submitted from. */
    plan: ref("GraduationPlan", true),
    student: ref("User", true),
    submittedBy: ref("User", true),
    submittedAt: { type: Date, required: true },
    /** The plan's assignments as submitted. */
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
    /** SUBMITTED until the coordinator decides. */
    /** Academic years whose Summer the advisor added to the plan. */
    summers: { type: [String], default: [] },
    /** Winter or Spring terms the advisor added after semester 10. */
    extraTerms: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: values("GraduationPlanSubmissionStatus"),
      required: true,
      default: "SUBMITTED",
    },
    decision: {
      note: { type: String, trim: true, maxlength: 1000 },
      decidedBy: ref("User"),
      decidedAt: Date,
    },
  },
  { timestamps: true },
);

graduationPlanSubmissionSchema.index({ status: 1, submittedAt: -1 });
graduationPlanSubmissionSchema.index({ plan: 1, status: 1 });
graduationPlanSubmissionSchema.index({ student: 1, submittedAt: -1 });

module.exports = mongoose.model(
  "GraduationPlanSubmission",
  graduationPlanSubmissionSchema,
  "graduationPlanSubmissions",
);
