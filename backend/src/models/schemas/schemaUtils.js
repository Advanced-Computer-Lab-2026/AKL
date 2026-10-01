const { Schema } = require("mongoose");
const enums = require("../enums");

const values = (name) => Object.values(enums[name]);
const ref = (refName, required = false) => ({
  type: Schema.Types.ObjectId,
  ref: refName,
  required,
});

module.exports = { Schema, values, ref };
