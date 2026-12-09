/**
 * @file assistantTools.service.js
 * @description Registry, RBAC (`roles`), confirmation (`danger`), and Stage 5
 * pre-mutation data snapshotting / revert hooks for AI assistant (`No'ta`) tools.
 */

const { z } = require("zod");
const { Role } = require("../models/enums");
const AppError = require("../utils/AppError");
const {
  ROLE_CAPABILITIES_CATALOG,
  ROLE_DISPLAY_LABELS,
  getNavigationPagesForUser,
} = require("./assistantNavigation.service");

const ALL_ROLES = Object.freeze([
  Role.STUDENT,
  Role.ADVISOR,
  Role.COORDINATOR,
  Role.ADMINISTRATOR,
]);

const PALETTE_LABELS = Object.freeze({
  espresso: "Espresso sidebar",
  light: "Light sidebar",
  sage: "Sage sidebar",
  dark: "Dark mode",
});

const VALID_PALETTES = ["espresso", "light", "sage", "dark"];

const toolRegistry = new Map();

/**
 * Registers an assistant tool definition.
 *
 * @param {Object} toolDef
 * @param {string} toolDef.name
 * @param {string} toolDef.description
 * @param {readonly string[]} toolDef.roles - Allowed user roles (`Roles` variable).
 * @param {boolean} toolDef.danger - Requires confirmation popup when true (`Danger` variable).
 * @param {"FRONTEND" | "BACKEND"} [toolDef.kind="BACKEND"]
 * @param {boolean} [toolDef.readOnly=false] - True for read-only lookup tools whose results feed the Main Agent without mutating data.
 * @param {import("zod").ZodTypeAny} [toolDef.parametersSchema]
 * @param {(args: any) => { title: string, description: string, confirmLabel?: string }} [toolDef.confirmPrompt]
 * @param {(ctx: { user: any, args: any, sessionContext?: any }) => Promise<any> | any} [toolDef.captureSnapshot]
 * @param {(ctx: { user: any, beforeState: any, args: any, sessionContext?: any }) => Promise<any> | any} [toolDef.revertSnapshot]
 * @param {(message: string, sessionContext?: any) => { matched: boolean, args?: any } | null} [toolDef.matchIntent]
 * @param {(ctx: { user: any, args: any, beforeState?: any }) => Promise<any>} [toolDef.execute]
 */
const registerAssistantTool = (toolDef) => {
  if (!toolDef || !toolDef.name) {
    throw new Error("Assistant tool definition requires a `name`.");
  }
  if (!Array.isArray(toolDef.roles) || toolDef.roles.length === 0) {
    throw new Error(
      `Assistant tool "${toolDef.name}" requires a non-empty \`roles\` array.`,
    );
  }
  if (typeof toolDef.danger !== "boolean") {
    throw new Error(
      `Assistant tool "${toolDef.name}" requires a boolean \`danger\` flag.`,
    );
  }
  const normalized = {
    kind: "BACKEND",
    readOnly: false,
    ...toolDef,
    readOnly: Boolean(toolDef.readOnly),
    roles: [...toolDef.roles],
  };
  toolRegistry.set(normalized.name, normalized);
  return normalized;
};

const unregisterAssistantTool = (name) => toolRegistry.delete(name);

// --- Built-in Tool: change_theme (Frontend tool implemented for testing) ---
registerAssistantTool({
  name: "change_theme",
  description:
    "Changes the website visual theme / color palette to one of: espresso, light, sage, or dark.",
  roles: ALL_ROLES,
  danger: false,
  kind: "FRONTEND",
  parametersSchema: z.object({
    theme: z.enum(VALID_PALETTES, {
      error: "Theme must be one of: espresso, light, sage, dark.",
    }),
  }),
  confirmPrompt: (args) => ({
    title: "Change website theme?",
    description: `Switch your display theme to ${PALETTE_LABELS[args?.theme] ?? args?.theme}?`,
    confirmLabel: "Change theme",
  }),
  captureSnapshot: ({ sessionContext }) => {
    const previousTheme = VALID_PALETTES.includes(sessionContext?.palette)
      ? sessionContext.palette
      : "espresso";
    return { theme: previousTheme };
  },
  revertSnapshot: ({ beforeState }) => {
    const previousTheme = VALID_PALETTES.includes(beforeState?.theme)
      ? beforeState.theme
      : "espresso";
    return {
      restoredArgs: { theme: previousTheme },
      replyText: `Reverted your theme back to ${PALETTE_LABELS[previousTheme]}.`,
      mood: "ok",
    };
  },
});

// --- Built-in Tool: navigate_to_page (Frontend navigation across role-allowed routes) ---
registerAssistantTool({
  name: "navigate_to_page",
  description:
    "Navigates the user to one of their allowed Jadwal website pages (must use an exact `to` path from the user's allowed navigationPages).",
  roles: ALL_ROLES,
  danger: false,
  kind: "FRONTEND",
  parametersSchema: z.object({
    to: z.string().min(1, "Target route path `to` is required."),
    label: z.string().optional(),
  }),
  confirmPrompt: (args) => ({
    title: "Navigate to page?",
    description: `Open ${args?.label || args?.to}?`,
    confirmLabel: "Open page",
  }),
});

// --- Built-in Tool: filter_page (Frontend search & filter control across Jadwal list pages) ---
registerAssistantTool({
  name: "filter_page",
  description:
    "Applies search text (`search`), structured filter fields (`filters` using keys from the page's `filterKeys`), or clears active filters (`clear: true`) on a Jadwal list/table page (optionally navigating to `page` first).",
  roles: ALL_ROLES,
  danger: false,
  kind: "FRONTEND",
  parametersSchema: z.object({
    page: z.string().optional(),
    search: z.string().optional(),
    filters: z
      .record(
        z.string(),
        z.union([z.string(), z.boolean(), z.array(z.string())]),
      )
      .optional(),
    clear: z.boolean().optional(),
  }),
  confirmPrompt: (args) => ({
    title: args?.clear ? "Clear page filters?" : "Apply page filters?",
    description: args?.clear
      ? "Clear all active search and filter criteria on this page?"
      : "Update the active search and filter criteria on this page?",
    confirmLabel: args?.clear ? "Clear filters" : "Apply filters",
  }),
  captureSnapshot: ({ sessionContext }) => ({
    pathname:
      typeof sessionContext?.pathname === "string"
        ? sessionContext.pathname
        : "/",
    search:
      typeof sessionContext?.search === "string" ? sessionContext.search : "",
  }),
  revertSnapshot: ({ beforeState }) => ({
    restoredArgs: {
      page: beforeState?.pathname || "/",
      clear: true,
      restoreSearch: beforeState?.search || "",
    },
    replyText: "Reverted the page filters back to their previous state.",
    mood: "ok",
  }),
});

// --- Built-in Tool: type_in_textbox (Frontend text input & search box typing) ---
registerAssistantTool({
  name: "type_in_textbox",
  description:
    "Types text into a visible text box or search input on a Jadwal page (optionally navigating to `page` first, e.g. typing '61-' into the search box on /admin/students).",
  roles: ALL_ROLES,
  danger: false,
  kind: "FRONTEND",
  parametersSchema: z.object({
    page: z.string().optional(),
    target: z.string().min(1).default("search"),
    text: z.string(),
  }),
  confirmPrompt: (args) => ({
    title: "Type in text box?",
    description: `Enter "${args?.text ?? ""}" into ${args?.target ?? "search"}?`,
    confirmLabel: "Type text",
  }),
  captureSnapshot: ({ sessionContext }) => ({
    pathname:
      typeof sessionContext?.pathname === "string"
        ? sessionContext.pathname
        : "/",
    search:
      typeof sessionContext?.search === "string" ? sessionContext.search : "",
  }),
  revertSnapshot: ({ beforeState }) => ({
    restoredArgs: {
      page: beforeState?.pathname || "/",
      target: "search",
      text: "",
      restoreSearch: beforeState?.search || "",
    },
    replyText: "Reverted the text box back to its previous state.",
    mood: "ok",
  }),
});

// --- Built-in Tool: logout (Frontend session sign-out, gated by confirmation) ---
registerAssistantTool({
  name: "logout",
  description:
    "Logs the user out of their current Jadwal session after confirmation.",
  roles: ALL_ROLES,
  danger: true,
  kind: "FRONTEND",
  parametersSchema: z.object({}),
  confirmPrompt: () => ({
    title: "Log out?",
    description: "Are you sure you want to sign out of your Jadwal session?",
    confirmLabel: "Log out",
  }),
});

// --- Built-in Tool: export_data (Frontend PDF/CSV export trigger) ---
registerAssistantTool({
  name: "export_data",
  description:
    "Exports or downloads a PDF or CSV file from the current page (or navigates to `page` first if specified).",
  roles: ALL_ROLES,
  danger: false,
  kind: "FRONTEND",
  parametersSchema: z.object({
    format: z.enum(["pdf", "csv", "any"]).default("any"),
    page: z.string().optional(),
  }),
  confirmPrompt: (args) => ({
    title: "Export file?",
    description: `Export ${args?.format && args.format !== "any" ? args.format.toUpperCase() : "data"} from this page?`,
    confirmLabel: "Export",
  }),
});

// --- Built-in Tool: manage_popups (Frontend popup/toast/peek preference & dismissal) ---
registerAssistantTool({
  name: "manage_popups",
  description:
    "Disables or enables assistant/notification popups, or dismisses any currently open modal/toast popups.",
  roles: ALL_ROLES,
  danger: false,
  kind: "FRONTEND",
  parametersSchema: z.object({
    action: z.enum(["disable", "enable", "dismiss"]).default("disable"),
  }),
  confirmPrompt: (args) => ({
    title: "Manage popups?",
    description: `${args?.action === "enable" ? "Enable" : args?.action === "dismiss" ? "Dismiss" : "Disable"} website popups?`,
    confirmLabel: "Apply",
  }),
  captureSnapshot: ({ sessionContext }) => ({
    popupsDisabled: Boolean(sessionContext?.popupsDisabled),
  }),
  revertSnapshot: ({ beforeState }) => ({
    restoredArgs: {
      action: beforeState?.popupsDisabled ? "disable" : "enable",
    },
    replyText: `Restored popups to ${beforeState?.popupsDisabled ? "disabled" : "enabled"}.`,
    mood: "ok",
  }),
});

const getAssistantTool = (name) => toolRegistry.get(name) ?? null;

const getAllRegisteredTools = () => [...toolRegistry.values()];

const canRoleUseTool = (tool, role) =>
  Boolean(
    tool && role && Array.isArray(tool.roles) && tool.roles.includes(role),
  );

/**
 * Converts a Zod `parametersSchema` into a plain JSON Schema object for LLM prompts.
 */
const serializeToolParameters = (parametersSchema) => {
  if (!parametersSchema) {
    return { type: "object", properties: {} };
  }
  try {
    const jsonSchema = z.toJSONSchema(parametersSchema, {
      unrepresentable: "any",
    });
    if (jsonSchema && typeof jsonSchema === "object") {
      const { $schema: _ignored, ...rest } = jsonSchema;
      return rest;
    }
  } catch {
    // Fall back to empty object schema if conversion fails
  }
  return { type: "object", properties: {} };
};

/**
 * Returns only the tools permitted for `role`, formatted for the subagent/main agent,
 * including each tool's parameter JSON Schema, `roles`, `danger`, `kind`, and `readOnly`.
 */
const getToolsForRole = (role) => {
  const allowed = [];
  for (const tool of toolRegistry.values()) {
    if (canRoleUseTool(tool, role)) {
      allowed.push({
        name: tool.name,
        description: tool.description,
        roles: [...tool.roles],
        danger: tool.danger,
        kind: tool.kind,
        readOnly: Boolean(tool.readOnly),
        parameters: serializeToolParameters(tool.parametersSchema),
      });
    }
  }
  return allowed;
};

/**
 * Returns the full awareness catalog of all registered tools and known website
 * capabilities across roles, annotated with `permittedForCurrentUser` and `roles`
 * so the AI knows when an action exists even if the current user's role cannot run it.
 */
const getToolCatalogForUser = (role) => {
  const catalogByName = new Map();

  for (const tool of toolRegistry.values()) {
    catalogByName.set(tool.name, {
      name: tool.name,
      description: tool.description,
      roles: [...tool.roles],
      allowedRoleLabels: tool.roles.map((r) => ROLE_DISPLAY_LABELS[r] || r),
      danger: tool.danger,
      kind: tool.kind,
      readOnly: Boolean(tool.readOnly),
      executable: true,
      permittedForCurrentUser: canRoleUseTool(tool, role),
    });
  }

  for (const cap of ROLE_CAPABILITIES_CATALOG) {
    if (catalogByName.has(cap.name)) continue;
    catalogByName.set(cap.name, {
      name: cap.name,
      description: cap.description,
      roles: [...cap.roles],
      allowedRoleLabels: cap.roles.map((r) => ROLE_DISPLAY_LABELS[r] || r),
      danger: Boolean(cap.danger),
      kind: "BACKEND",
      readOnly: false,
      executable: false,
      relatedPage: cap.relatedPage,
      permittedForCurrentUser: Boolean(role && cap.roles.includes(role)),
    });
  }

  return [...catalogByName.values()];
};

/**
 * Builds human-readable confirmation dialog copy when `tool.danger === true`.
 */
const buildConfirmationPrompt = (tool, args) => {
  if (typeof tool.confirmPrompt === "function") {
    const custom = tool.confirmPrompt(args);
    return {
      title: custom.title || `Confirm ${tool.name}`,
      description:
        custom.description || "Please confirm that you want to run this action.",
      confirmLabel: custom.confirmLabel || "Confirm",
    };
  }
  return {
    title: "Confirm assistant action",
    description: `Are you sure you want No'ta to perform "${tool.name}"?`,
    confirmLabel: "Confirm",
  };
};

/**
 * Validates that `toolName` exists, `user.role` is in `tool.roles`, and `args`
 * match `tool.parametersSchema`. Throws 404 / 403 / 400 `AppError` on failure.
 */
const authorizeAndValidateToolCall = (user, toolName, rawArgs = {}) => {
  const tool = getAssistantTool(toolName);
  if (!tool) {
    throw new AppError(
      `Unknown assistant tool "${toolName}".`,
      404,
      "ASSISTANT_TOOL_NOT_FOUND",
    );
  }
  if (!canRoleUseTool(tool, user?.role)) {
    throw new AppError(
      "Your role is not permitted to perform this assistant action.",
      403,
      "ASSISTANT_TOOL_FORBIDDEN",
    );
  }

  let validatedArgs = rawArgs ?? {};
  if (tool.parametersSchema) {
    const parsed = tool.parametersSchema.safeParse(validatedArgs);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || "Invalid tool arguments.",
        400,
        "ASSISTANT_TOOL_INVALID_ARGS",
      );
    }
    validatedArgs = parsed.data;
  }

  if (tool.name === "navigate_to_page") {
    const allowedPages = getNavigationPagesForUser(
      user?.role,
      user?.studentProfile?.studentType,
    );
    const matchedPage = allowedPages.find((p) => p.to === validatedArgs.to);
    if (!matchedPage) {
      throw new AppError(
        "Your role is not permitted to navigate to that page.",
        403,
        "ASSISTANT_TOOL_FORBIDDEN",
      );
    }
    validatedArgs = {
      to: matchedPage.to,
      label: validatedArgs.label || matchedPage.label,
    };
  }

  if (
    (tool.name === "filter_page" ||
      tool.name === "type_in_textbox" ||
      tool.name === "export_data") &&
    validatedArgs.page
  ) {
    const allowedPages = getNavigationPagesForUser(
      user?.role,
      user?.studentProfile?.studentType,
    );
    const matchedPage = allowedPages.find((p) => p.to === validatedArgs.page);
    if (!matchedPage) {
      throw new AppError(
        `Your role is not permitted to access that page for ${tool.name}.`,
        403,
        "ASSISTANT_TOOL_FORBIDDEN",
      );
    }
    validatedArgs = {
      ...validatedArgs,
      page: matchedPage.to,
    };
  }

  return { tool, args: validatedArgs };
};

module.exports = {
  ALL_ROLES,
  PALETTE_LABELS,
  VALID_PALETTES,
  registerAssistantTool,
  unregisterAssistantTool,
  getAssistantTool,
  getAllRegisteredTools,
  canRoleUseTool,
  getToolsForRole,
  getToolCatalogForUser,
  serializeToolParameters,
  buildConfirmationPrompt,
  authorizeAndValidateToolCall,
};
