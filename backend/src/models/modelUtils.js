/**
 * @file modelUtils.js
 * @description Utility functions and shared configuration for Mongoose models and schemas.
 */

const mongoose = require("mongoose");
const { Schema } = mongoose;
const enums = require("./enums");
const embedded = require("./schemas");

/**
 * Retrieves all values for a given enumeration name.
 *
 * @param {string} name - The name of the enumeration in the enums configuration.
 * @returns {string[]} An array of all values defined for the specified enumeration.
 */
const values = (name) => Object.values(enums[name]);

/**
 * Creates a standard Mongoose reference field configuration.
 *
 * @param {string} name - The name of the model being referenced.
 * @param {boolean} [required=false] - Whether the reference is required.
 * @returns {Object} A schema definition for an ObjectId reference.
 */
const ref = (name, required = false) => ({
  type: Schema.Types.ObjectId,
  ref: name,
  required,
});

/**
 * Standard audit fields to track who created and last updated a document.
 * @type {Object}
 */
const audit = { createdBy: ref("User", true), updatedBy: ref("User") };

/**
 * Standard Mongoose timestamp configuration.
 * @type {Object}
 */
const timestamps = { timestamps: true };

module.exports = { mongoose, Schema, embedded, values, ref, audit, timestamps };
