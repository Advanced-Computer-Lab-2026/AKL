/**
 * @file assistantTools.service.js
 * @description Registry, RBAC (`roles`), confirmation (`danger`), and Stage 5
 * pre-mutation data snapshotting / revert hooks for AI assistant (`No'ta`) tools.
 */

const { z } = require("zod");
const { Role } = require("../models/enums");
const AppError = require("../utils/AppError");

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
  serializeToolParameters,
  buildConfirmationPrompt,
  authorizeAndValidateToolCall,
};
