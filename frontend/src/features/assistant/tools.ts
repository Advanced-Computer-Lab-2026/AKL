import { ROLES, type Role, type StudentProfile } from "@/lib/auth-types";
import { isPaletteId, PALETTES, type PaletteId } from "@/lib/palettes";

import { dispatchAssistantApplyFilters } from "./events";
import { assistantPages } from "./pages";
import type { AssistantReply, AssistantRevertInfo } from "./types";

export interface AssistantToolContext {
  role: Role;
  studentType?: StudentProfile["studentType"];
  token?: string | null;
  pathname?: string;
  palette: PaletteId;
  setPalette: (palette: PaletteId) => void;
  navigate?: (to: string) => void;
}

export interface AssistantToolConfirmation {
  title: string;
  description: string;
  confirmLabel: string;
  confirmVariant?: "default" | "destructive";
}

export interface AssistantToolCallDescriptor {
  callId: string;
  snapshotId?: string;
  toolName: string;
  args: Record<string, unknown>;
  beforeState?: Record<string, unknown>;
  /** Roles permitted to invoke this tool (`Roles` variable). */
  roles: readonly Role[];
  /** True if a confirmation popup must be accepted before executing (`Danger` variable). */
  danger: boolean;
  kind: "FRONTEND" | "BACKEND";
  readOnly?: boolean;
  confirmation?: {
    title: string;
    description: string;
    confirmLabel?: string;
  };
}

export interface AssistantToolDefinition<
  TArgs extends Record<string, unknown> = Record<string, unknown>,
> {
  name: string;
  description: string;
  /** Set of user roles permitted to run this action (`Roles` variable). */
  roles: readonly Role[];
  /** Whether this action requires a confirmation popup before running (`Danger` variable). */
  danger: boolean;
  /** Execution target: `"FRONTEND"` for browser UI actions, `"BACKEND"` for server API actions. */
  kind: "FRONTEND" | "BACKEND";
  readOnly?: boolean;
  confirmPrompt?: (args: TArgs) => AssistantToolConfirmation;
  /** Stage 5: Captures pre-mutation UI data before `execute` runs. */
  captureSnapshot?: (context: AssistantToolContext) => Record<string, unknown>;
  /** Stage 5: Restores `beforeState` on error or when the user clicks "Revert changes". */
  revert?: (
    beforeState: Record<string, unknown>,
    context: AssistantToolContext,
  ) => Promise<AssistantReply | void> | AssistantReply | void;
  execute?: (
    args: TArgs,
    context: AssistantToolContext,
  ) => Promise<AssistantReply | void> | AssistantReply | void;
}

export type ToolExecutionOutcome =
  | {
      status: "executed";
      reply?: AssistantReply;
      revert?: AssistantRevertInfo;
    }
  | { status: "forbidden"; reply: AssistantReply }
  | {
      status: "needs_confirmation";
      toolCall: AssistantToolCallDescriptor;
      confirmation: AssistantToolConfirmation;
    };

const frontendTools = new Map<string, AssistantToolDefinition>();

export function registerAssistantTool<
  TArgs extends Record<string, unknown> = Record<string, unknown>,
>(definition: AssistantToolDefinition<TArgs>): AssistantToolDefinition<TArgs> {
  frontendTools.set(
    definition.name,
    definition as unknown as AssistantToolDefinition,
  );
  return definition;
}

export function unregisterAssistantTool(name: string): boolean {
  return frontendTools.delete(name);
}

export function getRegisteredAssistantTool(
  name: string,
): AssistantToolDefinition | null {
  return frontendTools.get(name) ?? null;
}

export function canRoleUseAssistantTool(
  roles: readonly Role[],
  userRole: Role,
): boolean {
  return roles.includes(userRole);
}

export function getRegisteredToolsForRole(
  userRole: Role,
): AssistantToolDefinition[] {
  return [...frontendTools.values()].filter((tool) =>
    canRoleUseAssistantTool(tool.roles, userRole),
  );
}

function paletteLabel(id: PaletteId): string {
  return PALETTES.find((p) => p.id === id)?.label ?? id;
}

// --- Built-in Frontend Tool: change_theme (implemented for testing) ---
export const CHANGE_THEME_TOOL = registerAssistantTool<{ theme?: string }>({
  name: "change_theme",
  description:
    "Changes the website visual theme / palette to espresso, light, sage, or dark.",
  roles: ROLES,
  danger: false,
  kind: "FRONTEND",
  confirmPrompt: (args) => {
    const target =
      typeof args.theme === "string" && isPaletteId(args.theme)
        ? paletteLabel(args.theme)
        : String(args.theme ?? "the selected theme");
    return {
      title: "Change website theme?",
      description: `Switch your display theme to ${target}?`,
      confirmLabel: "Change theme",
      confirmVariant: "default",
    };
  },
  captureSnapshot: (context) => ({
    theme: context.palette,
  }),
  revert: (beforeState, context) => {
    const rawPrev =
      typeof beforeState.theme === "string" ? beforeState.theme : null;
    const restoredTheme: PaletteId = isPaletteId(rawPrev)
      ? rawPrev
      : "espresso";
    context.setPalette(restoredTheme);
    return {
      text: `Reverted your theme back to ${paletteLabel(restoredTheme)}.`,
      mood: "ok",
    };
  },
  execute: (args, context) => {
    const rawTheme = typeof args.theme === "string" ? args.theme : null;
    if (!isPaletteId(rawTheme)) {
      return {
        text: "That theme isn't recognized. Choose Espresso, Light, Sage, or Dark mode.",
        mood: "bad",
      };
    }
    context.setPalette(rawTheme);
    return {
      text: `Switched your theme to ${paletteLabel(rawTheme)}.`,
      mood: "ok",
    };
  },
});

// --- Built-in Frontend Tool: navigate_to_page ---
export const NAVIGATE_TO_PAGE_TOOL = registerAssistantTool<{
  to?: string;
  label?: string;
}>({
  name: "navigate_to_page",
  description:
    "Navigates the user to one of their allowed Jadwal website pages.",
  roles: ROLES,
  danger: false,
  kind: "FRONTEND",
  confirmPrompt: (args) => ({
    title: "Navigate to page?",
    description: `Open ${args.label ?? args.to ?? "the requested page"}?`,
    confirmLabel: "Open page",
    confirmVariant: "default",
  }),
  execute: (args, context) => {
    const targetTo = typeof args.to === "string" ? args.to : "";
    const allowedPages = assistantPages(context.role, context.studentType);
    const matched = allowedPages.find((page) => page.to === targetTo);
    if (!matched) {
      return {
        text: "Your role does not have access to that page.",
        mood: "bad",
      };
    }
    context.navigate?.(matched.to);
    return {
      text: `Opening ${matched.label}.`,
      mood: "ok",
      link: { label: matched.label, to: matched.to },
    };
  },
});

// --- Built-in Frontend Tool: filter_page ---
export const FILTER_PAGE_TOOL = registerAssistantTool<{
  page?: string;
  search?: string;
  filters?: Record<string, string | boolean | string[]>;
  clear?: boolean;
  restoreSearch?: string;
}>({
  name: "filter_page",
  description:
    "Applies search and filter criteria on a Jadwal list page (navigating to `page` if provided) or clears active filters.",
  roles: ROLES,
  danger: false,
  kind: "FRONTEND",
  confirmPrompt: (args) => ({
    title: args.clear ? "Clear page filters?" : "Apply page filters?",
    description: args.clear
      ? "Clear all active search and filter criteria?"
      : "Update the active search and filter criteria?",
    confirmLabel: args.clear ? "Clear filters" : "Apply filters",
    confirmVariant: "default",
  }),
  captureSnapshot: (context) => ({
    pathname:
      context.pathname ??
      (typeof window !== "undefined" ? window.location.pathname : "/"),
    search: typeof window !== "undefined" ? window.location.search : "",
  }),
  revert: (beforeState, context) => {
    const prevPath =
      typeof beforeState.pathname === "string" ? beforeState.pathname : "/";
    const prevSearch =
      typeof beforeState.search === "string" ? beforeState.search : "";
    context.navigate?.(`${prevPath}${prevSearch}`);
    dispatchAssistantApplyFilters({
      pathname: prevPath,
      clear: true,
    });
    return {
      text: "Reverted the page filters back to their previous state.",
      mood: "ok",
    };
  },
  execute: (args, context) => {
    const allowedPages = assistantPages(context.role, context.studentType);
    const requestedPage = typeof args.page === "string" ? args.page : undefined;
    const currentPath =
      context.pathname ??
      (typeof window !== "undefined" ? window.location.pathname : "/");
    const targetPath = requestedPage || currentPath;

    if (requestedPage) {
      const matched = allowedPages.find((p) => p.to === requestedPage);
      if (!matched) {
        return {
          text: "Your role does not have access to filter that page.",
          mood: "bad",
        };
      }
    }

    if (typeof args.restoreSearch === "string") {
      context.navigate?.(`${targetPath}${args.restoreSearch}`);
      dispatchAssistantApplyFilters({ pathname: targetPath, clear: true });
      return {
        text: "Reverted the page filters back to their previous state.",
        mood: "ok",
      };
    }

    const params = new URLSearchParams();
    if (!args.clear) {
      const searchText =
        typeof args.search === "string" ? args.search.trim() : "";
      if (searchText) {
        params.set("q", searchText);
      }
      if (args.filters && typeof args.filters === "object") {
        for (const [key, val] of Object.entries(args.filters)) {
          if (val === undefined || val === null) continue;
          if (Array.isArray(val)) {
            if (val.length > 0) params.set(key, val.join(","));
          } else if (typeof val === "boolean") {
            if (val) params.set(key, "true");
          } else if (String(val).trim()) {
            params.set(key, String(val).trim());
          }
        }
      }
    }

    const queryString = params.toString();
    const nextUrl = queryString ? `${targetPath}?${queryString}` : targetPath;
    context.navigate?.(nextUrl);

    dispatchAssistantApplyFilters({
      pathname: targetPath,
      search: args.search,
      filters: args.filters,
      clear: Boolean(args.clear),
    });

    const pageInfo = allowedPages.find((p) => p.to === targetPath);
    if (args.clear) {
      return {
        text: pageInfo
          ? `Cleared filters on ${pageInfo.label}.`
          : "Cleared the active filters.",
        mood: "ok",
        ...(pageInfo ? { link: { label: pageInfo.label, to: pageInfo.to } } : {}),
      };
    }

    return {
      text: pageInfo
        ? `Applied filters on ${pageInfo.label}.`
        : "Applied the requested filters.",
      mood: "ok",
      ...(pageInfo ? { link: { label: pageInfo.label, to: pageInfo.to } } : {}),
    };
  },
});

function setNativeInputValue(
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string,
): void {
  const proto =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  if (descriptor?.set) {
    descriptor.set.call(element, value);
  } else {
    element.value = value;
  }
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

function findMatchingTextBox(
  target: string,
): HTMLInputElement | HTMLTextAreaElement | null {
  if (typeof document === "undefined") return null;
  const needle = target.trim().toLowerCase();
  const candidates = Array.from(
    document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]):not([disabled]), textarea:not([disabled])',
    ),
  ).filter((el) => {
    const placeholder = el.getAttribute("placeholder")?.toLowerCase() ?? "";
    if (placeholder.includes("no'ta")) return false;
    if (el.closest('[data-assistant-panel="true"]')) return false;
    return true;
  });

  if (candidates.length === 0) return null;

  for (const el of candidates) {
    const aria = el.getAttribute("aria-label")?.toLowerCase() ?? "";
    const placeholder = el.getAttribute("placeholder")?.toLowerCase() ?? "";
    const name = el.getAttribute("name")?.toLowerCase() ?? "";
    const id = el.getAttribute("id")?.toLowerCase() ?? "";
    const role = el.getAttribute("role")?.toLowerCase() ?? "";
    const type = el.getAttribute("type")?.toLowerCase() ?? "";
    const labelText = el.id
      ? (
          document
            .querySelector(`label[for="${CSS.escape(el.id)}"]`)
            ?.textContent?.toLowerCase() ?? ""
        )
      : "";

    if (
      aria.includes(needle) ||
      placeholder.includes(needle) ||
      labelText.includes(needle) ||
      name === needle ||
      id === needle ||
      (needle === "search" &&
        (type === "search" ||
          role === "searchbox" ||
          placeholder.includes("search") ||
          aria.includes("search")))
    ) {
      return el;
    }
  }

  return null;
}

// --- Built-in Frontend Tool: type_in_textbox ---
export const TYPE_IN_TEXTBOX_TOOL = registerAssistantTool<{
  page?: string;
  target?: string;
  text?: string;
  restoreSearch?: string;
}>({
  name: "type_in_textbox",
  description:
    "Types text into a visible text box or search input on a Jadwal page (navigating to `page` first if provided).",
  roles: ROLES,
  danger: false,
  kind: "FRONTEND",
  confirmPrompt: (args) => ({
    title: "Type in text box?",
    description: `Enter "${args.text ?? ""}" into ${args.target ?? "search"}?`,
    confirmLabel: "Type text",
    confirmVariant: "default",
  }),
  captureSnapshot: (context) => ({
    pathname:
      context.pathname ??
      (typeof window !== "undefined" ? window.location.pathname : "/"),
    search: typeof window !== "undefined" ? window.location.search : "",
  }),
  revert: (beforeState, context) => {
    const prevPath =
      typeof beforeState.pathname === "string" ? beforeState.pathname : "/";
    const prevSearch =
      typeof beforeState.search === "string" ? beforeState.search : "";
    context.navigate?.(`${prevPath}${prevSearch}`);
    dispatchAssistantApplyFilters({ pathname: prevPath, clear: true });
    return {
      text: "Reverted the text box back to its previous state.",
      mood: "ok",
    };
  },
  execute: (args, context) => {
    const allowedPages = assistantPages(context.role, context.studentType);
    const requestedPage = typeof args.page === "string" ? args.page : undefined;
    const currentPath =
      context.pathname ??
      (typeof window !== "undefined" ? window.location.pathname : "/");
    const targetPath = requestedPage || currentPath;

    if (requestedPage) {
      const matched = allowedPages.find((p) => p.to === requestedPage);
      if (!matched) {
        return {
          text: "Your role does not have access to that page.",
          mood: "bad",
        };
      }
    }

    if (typeof args.restoreSearch === "string") {
      context.navigate?.(`${targetPath}${args.restoreSearch}`);
      dispatchAssistantApplyFilters({ pathname: targetPath, clear: true });
      return {
        text: "Reverted the text box back to its previous state.",
        mood: "ok",
      };
    }

    const targetBox =
      typeof args.target === "string" && args.target.trim()
        ? args.target.trim()
        : "search";
    const textValue = typeof args.text === "string" ? args.text : "";

    const isSearchBox =
      targetBox.toLowerCase() === "search" ||
      targetBox.toLowerCase().includes("search") ||
      targetBox.toLowerCase() === "q";

    if (isSearchBox) {
      const nextUrl = textValue.trim()
        ? `${targetPath}?q=${encodeURIComponent(textValue.trim())}`
        : targetPath;
      context.navigate?.(nextUrl);
      dispatchAssistantApplyFilters({
        pathname: targetPath,
        search: textValue,
      });
    }

    const matchedInput = findMatchingTextBox(targetBox);
    if (matchedInput) {
      setNativeInputValue(matchedInput, textValue);
    }

    const pageInfo = allowedPages.find((p) => p.to === targetPath);
    return {
      text: pageInfo
        ? `Entered "${textValue}" into the ${targetBox} box on ${pageInfo.label}.`
        : `Entered "${textValue}" into the ${targetBox} box.`,
      mood: "ok",
      ...(pageInfo ? { link: { label: pageInfo.label, to: pageInfo.to } } : {}),
    };
  },
});

function resolveConfirmation(
  toolCall: AssistantToolCallDescriptor,
  localTool: AssistantToolDefinition | null,
): AssistantToolConfirmation {
  if (localTool?.confirmPrompt) {
    return localTool.confirmPrompt(toolCall.args);
  }
  if (toolCall.confirmation) {
    return {
      title: toolCall.confirmation.title || "Confirm assistant action",
      description:
        toolCall.confirmation.description ||
        "Please confirm before No'ta performs this action.",
      confirmLabel: toolCall.confirmation.confirmLabel || "Confirm",
      confirmVariant: "destructive",
    };
  }
  return {
    title: "Confirm assistant action",
    description: `Allow No'ta to run "${toolCall.toolName}"?`,
    confirmLabel: "Confirm",
    confirmVariant: "destructive",
  };
}

/**
 * Enforces `roles`, `danger`, and Stage 5 pre-change snapshotting / abnormal rollback
 * on an incoming assistant tool call.
 */
export async function evaluateAssistantToolCall(
  toolCall: AssistantToolCallDescriptor,
  context: AssistantToolContext,
  options: { confirmed?: boolean } = {},
): Promise<ToolExecutionOutcome> {
  const localTool = getRegisteredAssistantTool(toolCall.toolName);
  const allowedRoles = localTool?.roles ?? toolCall.roles;

  if (!canRoleUseAssistantTool(allowedRoles, context.role)) {
    return {
      status: "forbidden",
      reply: {
        text: "Your role does not have permission to perform this action.",
        mood: "bad",
      },
    };
  }

  const requiresConfirmation = Boolean(localTool?.danger || toolCall.danger);
  if (requiresConfirmation && !options.confirmed) {
    // Capture live pre-change snapshot before opening confirmation dialog
    const beforeState =
      localTool?.captureSnapshot?.(context) ?? toolCall.beforeState ?? {};
    return {
      status: "needs_confirmation",
      toolCall: { ...toolCall, beforeState },
      confirmation: resolveConfirmation(toolCall, localTool),
    };
  }

  if (toolCall.kind === "FRONTEND") {
    if (!localTool?.execute) {
      return {
        status: "forbidden",
        reply: {
          text: `The frontend tool "${toolCall.toolName}" is not available.`,
          mood: "bad",
        },
      };
    }

    // Stage 5: Capture pre-change snapshot right before mutating client state
    const beforeState =
      toolCall.beforeState && Object.keys(toolCall.beforeState).length > 0
        ? toolCall.beforeState
        : (localTool.captureSnapshot?.(context) ?? {});

    try {
      const result = await localTool.execute(toolCall.args, context);
      const revertInfo: AssistantRevertInfo | undefined = localTool.revert
        ? {
            snapshotId: toolCall.snapshotId ?? toolCall.callId,
            toolName: toolCall.toolName,
            kind: "FRONTEND",
            beforeState,
            reverted: false,
          }
        : undefined;

      const replyWithRevert = result
        ? {
            ...result,
            ...(revertInfo && result.mood !== "bad"
              ? { revert: revertInfo }
              : {}),
          }
        : undefined;

      return {
        status: "executed",
        ...(replyWithRevert ? { reply: replyWithRevert } : {}),
        ...(revertInfo && result?.mood !== "bad" ? { revert: revertInfo } : {}),
      };
    } catch (err) {
      // Abnormal circumstances: automatically roll back to Stage 5 snapshot
      if (localTool.revert) {
        await Promise.resolve(localTool.revert(beforeState, context)).catch(
          () => {},
        );
      }
      throw err;
    }
  }

  // Non-dangerous BACKEND tools already executed on the server during `/api/assistant`.
  return { status: "executed" };
}

/**
 * Restores a frontend tool's pre-change snapshot when the user clicks "Revert changes".
 */
export async function revertFrontendToolSnapshot(
  revertInfo: AssistantRevertInfo,
  context: AssistantToolContext,
): Promise<AssistantReply> {
  const localTool = getRegisteredAssistantTool(revertInfo.toolName);
  if (
    localTool &&
    !canRoleUseAssistantTool(localTool.roles, context.role)
  ) {
    return {
      text: "Your role does not have permission to revert this action.",
      mood: "bad",
    };
  }
  if (localTool?.revert) {
    const result = await localTool.revert(revertInfo.beforeState, context);
    if (result) return result;
  }
  return {
    text: "Reverted the changes back to their previous state.",
    mood: "ok",
  };
}
