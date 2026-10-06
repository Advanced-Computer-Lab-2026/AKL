/**
 * @file actorSnapshot.schema.js
 * @description Embedded schema for ActorSnapshot, recording the state of a user at the time of an action.
 */

const { Schema, values } = require("./schemaUtils");

// SchemaPlan.md embedded type: ActorSnapshot.
/**
 * Mongoose schema for ActorSnapshot.
 * @type {mongoose.Schema}
 */
module.exports = new Schema(
  {
    /**
     * Full name of the actor.
     * @type {String}
     */
    fullName: { type: String, required: true },
    /**
     * Email address of the actor.
     * @type {String}
     */
    email: { type: String, required: true },
    /**
     * Role of the actor at the time of the action.
     * @type {String}
     */
    role: { type: String, enum: values("Role"), required: true },
  },
  { _id: false },
);
