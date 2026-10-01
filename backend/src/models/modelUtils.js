const mongoose = require("mongoose");
const { Schema } = mongoose;
const enums = require("./enums");
const embedded = require("./schemas");

const values = (name) => Object.values(enums[name]);
const ref = (name, required = false) => ({
  type: Schema.Types.ObjectId,
  ref: name,
  required,
});
const audit = { createdBy: ref("User", true), updatedBy: ref("User") };
const timestamps = { timestamps: true };

module.exports = { mongoose, Schema, embedded, values, ref, audit, timestamps };
