// SchemaPlan.md section 7: sprint 2 extra-hours workflow.
const { mongoose, ref, values } = require("./modelUtils");
const schema = new mongoose.Schema(
  {
    request: ref("ExtraHoursRequest", true),
    student: ref("User", true),
    reference: { type: String, required: true },
    sessionId: String,
    checkoutUrl: String,
    status: {
      type: String,
      enum: values("GatewayStatus"),
      default: "PROCESSING",
    },
    amountCents: { type: Number, required: true },
    failureReason: String,
  },
  { timestamps: true },
);
schema.index({ reference: 1 }, { unique: true });
schema.index({ sessionId: 1 }, { unique: true, sparse: true });
schema.index({ request: 1, createdAt: -1 });
module.exports = mongoose.model("GatewayAttempt", schema, "gatewayAttempts");
