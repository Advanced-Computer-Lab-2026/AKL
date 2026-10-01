const { mongoose, ref, timestamps } = require("./modelUtils");

// SchemaPlan.md section 3.1: mailingLists.
const mailingListSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    description: String,
    owner: ref("User", true),
    members: { type: [ref("User")], required: true },
  },
  timestamps,
);

mailingListSchema.index({ owner: 1 });

module.exports = mongoose.model(
  "MailingList",
  mailingListSchema,
  "mailingLists",
);
