/**
 * @file MailingList.model.js
 * @description Mongoose model for MailingList entities, managing groups of users for bulk communication.
 */

const { mongoose, ref, timestamps } = require("./modelUtils");

// SchemaPlan.md section 3.1: mailingLists.
/**
 * Mongoose schema for MailingList entities.
 * @type {mongoose.Schema}
 */
const mailingListSchema = new mongoose.Schema(
  {
    /**
     * Name of the mailing list.
     * @type {String}
     */
    name: { type: String, required: true },
    /**
     * Optional description of the mailing list's purpose.
     * @type {String}
     */
    description: String,
    /**
     * Reference to the User who owns and manages the list.
     * @type {mongoose.Types.ObjectId}
     */
    owner: ref("User", true),
    /**
     * List of User references who are members of this mailing list.
     * @type {mongoose.Types.ObjectId[]}
     */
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
