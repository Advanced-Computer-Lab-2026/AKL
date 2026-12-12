/**
 * @file assistantToolAccess.js
 * @description Which assistant tools each role may use, and whose records a
 * user may look up through No'ta. The agent checks these before running any
 * backend tool, and only offers Gemini the tools the signed-in role may use,
 * so No'ta can never do more than the user could do in Jadwal themselves.
 */

const { Role } = require("../models/enums");

const ALL_ROLES = Object.freeze(Object.values(Role));
const STAFF_LEADS = Object.freeze([Role.COORDINATOR, Role.ADMINISTRATOR]);
const ADMIN_ONLY = Object.freeze([Role.ADMINISTRATOR]);

/**
 * Roles allowed to run each backend tool. A tool missing from this map is
 * refused for everyone, so a new backend tool stays off until it is listed here.
 */
const BACKEND_TOOL_ROLES = Object.freeze({
  // Narrowed further per target by canViewUserRecords.
  get_user_overview: ALL_ROLES,
  query_database: STAFF_LEADS,
  aggregate_database: STAFF_LEADS,
  manage_academic_or_financial_request: STAFF_LEADS,
  send_user_notification: STAFF_LEADS,
  // Raw writes and account changes skip Jadwal's own workflows.
  mutate_database: ADMIN_ONLY,
  manage_user_account: ADMIN_ONLY,
});

/**
 * Backend tools that change data. No'ta never runs these straight away: he
 * describes the change and waits for the user to confirm it.
 */
const WRITE_TOOLS = Object.freeze(
  new Set([
    "mutate_database",
    "manage_user_account",
    "manage_academic_or_financial_request",
    "send_user_notification",
  ]),
);

/** Whether a tool changes data, so it needs the user's confirmation first. */
const needsConfirmation = (toolName) => WRITE_TOOLS.has(toolName);

/**
 * @param {string|undefined} role - The signed-in user's role.
 * @param {string} toolName - A backend tool name.
 * @returns {boolean} Whether that role may run the backend tool.
 */
const canRoleUseBackendTool = (role, toolName) =>
  Boolean(role) &&
  Object.hasOwn(BACKEND_TOOL_ROLES, toolName) &&
  BACKEND_TOOL_ROLES[toolName].includes(role);

/**
 * Keeps the function declarations the role may call. Browser-side (UI) tools
 * stay for every role; backend tools follow BACKEND_TOOL_ROLES.
 *
 * @param {Array<{name: string}>} declarations - Every Gemini function declaration.
 * @param {Set<string>} frontendToolNames - Names of the browser-side tools.
 * @param {string|undefined} role
 * @returns {Array<{name: string}>}
 */
const toolsForRole = (declarations, frontendToolNames, role) =>
  declarations.filter(
    (tool) =>
      frontendToolNames.has(tool.name) || canRoleUseBackendTool(role, tool.name),
  );

const sameId = (a, b) => a != null && b != null && String(a) === String(b);

/**
 * Whose records a viewer may read: their own, any for coordinators and
 * administrators, and an advisor's currently assigned students.
 *
 * @param {{_id: unknown, role: string}} viewer - The signed-in user.
 * @param {{_id: unknown, role: string, studentProfile?: Object}} target - The user being looked up.
 * @returns {boolean}
 */
const canViewUserRecords = (viewer, target) => {
  if (!viewer || !target) return false;
  if (sameId(viewer._id, target._id)) return true;
  if (STAFF_LEADS.includes(viewer.role)) return true;
  if (viewer.role === Role.ADVISOR && target.role === Role.STUDENT) {
    return (target.studentProfile?.advisorHistory || []).some(
      (entry) =>
        !entry.endedAt && sameId(entry.advisor?._id ?? entry.advisor, viewer._id),
    );
  }
  return false;
};

module.exports = {
  BACKEND_TOOL_ROLES,
  WRITE_TOOLS,
  canRoleUseBackendTool,
  canViewUserRecords,
  needsConfirmation,
  toolsForRole,
};
