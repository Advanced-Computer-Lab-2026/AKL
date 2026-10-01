/**
 * @file schemaUtils.js
 * @description Utility functions for defining shared schema patterns and references.
 */

const { Schema } = require("mongoose");
const enums = require("../enums");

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
 * @param {string} refName - The name of the model being referenced.
 * @param {boolean} [required=false] - Whether the reference is required.
 * @returns {Object} A schema definition for an ObjectId reference.
 */
const ref = (refName, required = false) => ({
  type: Schema.Types.ObjectId,
  ref: refName,
  required,
});

module.exports = { Schema, values, ref };
