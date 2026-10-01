/**
 * @file env.js
 * @description Manages application environment variables and ensures required configurations are present.
 */

require("dotenv").config();

/**
 * Validates that a required environment variable is present.
 *
 * @param {string} name - The name of the environment variable.
 * @param {any} value - The value of the environment variable.
 * @returns {any} The value of the environment variable if present.
 * @throws {Error} If the environment variable is missing.
 */
const required = (name, value) => {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
};

/**
 * Immutable environment configuration object.
 * @type {Object}
 * @property {string} nodeEnv - The current Node.js environment (e.g., 'development', 'production').
 * @property {number} port - The port number on which the server will listen.
 * @property {string} mongodbUri - The MongoDB connection string.
 * @property {string} jwtSecret - The secret key used for signing JWTs.
 * @property {string} accessTokenTtl - The time-to-live for access tokens.
 */
const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 5000),
  mongodbUri: required("MONGODB_URI", process.env.MONGODB_URI),
  jwtSecret: required("JWT_SECRET", process.env.JWT_SECRET),
  accessTokenTtl: required("ACCESS_TOKEN_TTL", process.env.ACCESS_TOKEN_TTL),
});

if (!Number.isInteger(env.port) || env.port < 1 || env.port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

module.exports = env;
