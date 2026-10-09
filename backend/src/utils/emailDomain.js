/**
 * @file emailDomain.js
 * @description Exact email-domain checks used to enforce the role/domain rule.
 */

const { Role } = require("../models/enums");
const {
  STUDENT_EMAIL_DOMAIN,
  STAFF_EMAIL_DOMAIN,
} = require("../config/constants");

const normalizeEmail = (email) => String(email ?? "").trim().toLowerCase();

/** Exact addresses allowed to be advisors despite not using the staff domain. */
const ADVISOR_EMAIL_EXCEPTIONS = new Set(["tala.gado@student.guc.edu.eg"]);

/**
 * Returns the domain after the last "@", trimmed and lowercased.
 *
 * @param {string} email - The email address.
 * @returns {string} The domain, or an empty string when there is no "@".
 */
const getEmailDomain = (email) => {
  const normalized = String(email ?? "").trim().toLowerCase();
  const at = normalized.lastIndexOf("@");
  return at === -1 ? "" : normalized.slice(at + 1);
};

/**
 * Returns the exact email domain a role must use.
 *
 * @param {string} role - A value from the Role enum.
 * @returns {string|null} The required domain, or null for an unknown role.
 */
const requiredDomainForRole = (role) => {
  if (role === Role.STUDENT) return STUDENT_EMAIL_DOMAIN;
  if (
    role === Role.ADVISOR ||
    role === Role.COORDINATOR ||
    role === Role.ADMINISTRATOR
  ) {
    return STAFF_EMAIL_DOMAIN;
  }
  return null;
};

/**
 * Checks that an email's domain exactly matches the domain required by a role.
 * "x@evil.student.guc.edu.eg" and "x@student.guc.edu.eg.com" are both rejected.
 *
 * @param {string} email - The email address.
 * @param {string} role - A value from the Role enum.
 * @returns {boolean} True when the domain is exactly the one the role requires.
 */
const isEmailAllowedForRole = (email, role) => {
  if (role === Role.ADVISOR && ADVISOR_EMAIL_EXCEPTIONS.has(normalizeEmail(email))) {
    return true;
  }
  const required = requiredDomainForRole(role);
  return required !== null && getEmailDomain(email) === required;
};

module.exports = { getEmailDomain, requiredDomainForRole, isEmailAllowedForRole };
