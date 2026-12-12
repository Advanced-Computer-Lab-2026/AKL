import { toast } from "sonner";

import { ROLES, type Role, type StudentProfile } from "@/lib/auth-types";
import { isPaletteId, PALETTES, type PaletteId } from "@/lib/palettes";
import {
  getNotificationPopupsEnabled,
  setNotificationPopupsEnabled,
} from "@/lib/preferences";

import { dispatchAssistantApplyFilters } from "./events";
import { assistantPages } from "./pages";
import type { AssistantReply, AssistantRevertInfo } from "./types";

export const POPUPS_DISABLED_STORAGE_KEY = "jadwal:disable-popups";
export const POPUPS_PREFERENCE_EVENT = "jadwal:popups-preference-changed";

export interface AssistantToolContext {
  role: Role;
  studentType?: StudentProfile["studentType"];
  token?: string | null;
  pathname?: string;
  palette: PaletteId;
  setPalette: (palette: PaletteId) => void;
  navigate?: (to: string) => void;
  logout?: () => void;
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
    confirmVariant?: "default" | "destructive";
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
    const targetTo = typeof args.to === "string" ? args.to.trim() : "";
    if (!targetTo.startsWith("/")) {
      return {
        text: "Invalid target page path.",
        mood: "bad",
      };
    }
    const basePath = targetTo.split("?")[0];
    const allowedPages = assistantPages(context.role, context.studentType);
    const matched = allowedPages.find((page) => page.to === basePath);
    const label = args.label || matched?.label || targetTo;
    context.navigate?.(targetTo);
    return {
      text: `Opening ${label}.`,
      mood: "ok",
      link: { label, to: targetTo },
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
    const targetPath = (requestedPage || currentPath).split("?")[0];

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
    const targetPath = (requestedPage || currentPath).split("?")[0];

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

// --- Built-in Frontend Tool: click_ui_element ---
function findClickableElement(label: string): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const needle = label.trim().toLowerCase();
  if (!needle) return null;

  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], [role="tab"], [role="menuitem"], [data-row-action]',
    ),
  ).filter((el) => !el.closest('[data-assistant-panel="true"]'));

  for (const el of candidates) {
    const text = (el.textContent ?? "").trim().toLowerCase();
    const aria = (el.getAttribute("aria-label") ?? "").trim().toLowerCase();
    if (text === needle || aria === needle) return el;
  }

  for (const el of candidates) {
    const text = (el.textContent ?? "").trim().toLowerCase();
    const aria = (el.getAttribute("aria-label") ?? "").trim().toLowerCase();
    if (text.includes(needle) || aria.includes(needle)) return el;
  }

  return null;
}

export const CLICK_UI_ELEMENT_TOOL = registerAssistantTool<{
  label?: string;
  page?: string;
}>({
  name: "click_ui_element",
  description:
    "Clicks a visible button, tab, link, or action control matching `label`.",
  roles: ROLES,
  danger: false,
  kind: "FRONTEND",
  execute: (args, context) => {
    const label = typeof args.label === "string" ? args.label.trim() : "";
    const currentPath =
      context.pathname ??
      (typeof window !== "undefined" ? window.location.pathname : "/");
    if (args.page && args.page !== currentPath) {
      context.navigate?.(args.page);
      window.setTimeout(() => {
        findClickableElement(label)?.click();
      }, 350);
      return {
        text: `Opened ${args.page} and clicked "${label}".`,
        mood: "ok",
      };
    }

    const el = findClickableElement(label);
    if (el) {
      el.click();
      return { text: `Clicked "${label}".`, mood: "ok" };
    }
    return { text: `Could not find "${label}" on this page.`, mood: "plain" };
  },
});

// --- Built-in Frontend Tool: logout ---
export const LOGOUT_TOOL = registerAssistantTool<Record<string, never>>({
  name: "logout",
  description: "Logs the user out of their current Jadwal session.",
  roles: ROLES,
  danger: false,
  kind: "FRONTEND",
  confirmPrompt: () => ({
    title: "Log out?",
    description: "Are you sure you want to sign out of your Jadwal session?",
    confirmLabel: "Log out",
    confirmVariant: "destructive",
  }),
  execute: (_args, context) => {
    context.logout?.();
    return {
      text: "Signed you out of your Jadwal session.",
      mood: "ok",
    };
  },
});

function findExportButton(
  format: "pdf" | "csv" | "any",
): HTMLButtonElement | HTMLAnchorElement | null {
  if (typeof document === "undefined") return null;
  const elements = Array.from(
    document.querySelectorAll<HTMLButtonElement | HTMLAnchorElement>(
      "button:not([disabled]), a[href], a[download]",
    ),
  ).filter((el) => !el.closest('[data-assistant-panel="true"]'));

  const matchesFormat = (text: string) => {
    const t = text.toLowerCase();
    if (format === "pdf") {
      return t.includes("pdf") || t.includes("print") || t.includes("download");
    }
    if (format === "csv") {
      return t.includes("csv");
    }
    return (
      t.includes("export") ||
      t.includes("download") ||
      t.includes("pdf") ||
      t.includes("csv")
    );
  };

  for (const el of elements) {
    const label = `${el.textContent ?? ""} ${el.getAttribute("aria-label") ?? ""} ${el.getAttribute("download") ?? ""}`;
    if (!matchesFormat(label)) continue;
    if (
      format !== "any" ||
      /\b(export|download|pdf|csv)\b/i.test(label)
    ) {
      return el;
    }
  }
  return null;
}

// --- Built-in Frontend Tool: export_data ---
export const EXPORT_DATA_TOOL = registerAssistantTool<{
  format?: "pdf" | "csv" | "any";
  page?: string;
}>({
  name: "export_data",
  description:
    "Exports or downloads a PDF or CSV file from the current page (or navigates to `page` first).",
  roles: ROLES,
  danger: false,
  kind: "FRONTEND",
  confirmPrompt: (args) => ({
    title: "Export file?",
    description: `Export ${args.format && args.format !== "any" ? args.format.toUpperCase() : "data"} from this page?`,
    confirmLabel: "Export",
    confirmVariant: "default",
  }),
  execute: (args, context) => {
    const format = args.format ?? "any";
    const allowedPages = assistantPages(context.role, context.studentType);
    const currentPath =
      context.pathname ??
      (typeof window !== "undefined" ? window.location.pathname : "/");
    const requestedPage = typeof args.page === "string" ? args.page : undefined;

    if (requestedPage && requestedPage !== currentPath) {
      const matched = allowedPages.find((p) => p.to === requestedPage);
      context.navigate?.(requestedPage);
      window.setTimeout(() => {
        findExportButton(format)?.click();
      }, 350);
      return {
        text: `Opening ${matched?.label ?? requestedPage} and triggering the ${format === "any" ? "file" : format.toUpperCase()} export.`,
        mood: "ok",
        link: { label: matched?.label ?? requestedPage, to: requestedPage },
      };
    }

    const exportBtn = findExportButton(format);
    if (exportBtn) {
      exportBtn.click();
      return {
        text: `Triggered ${format === "any" ? "file" : format.toUpperCase()} export.`,
        mood: "ok",
      };
    }

    return {
      text: `I couldn't find a ${format === "any" ? "PDF or CSV export" : `${format.toUpperCase()} export`} button on this page.`,
      mood: "plain",
    };
  },
});

function dismissOpenPopups(): number {
  let dismissed = 0;
  toast.dismiss();
  if (typeof document === "undefined") return dismissed;

  const dialogs = Array.from(
    document.querySelectorAll<HTMLElement>(
      '[role="dialog"], [role="alertdialog"]',
    ),
  ).filter((el) => !el.closest('[data-assistant-panel="true"]'));

  for (const dialog of dialogs) {
    const closeBtn = dialog.querySelector<HTMLButtonElement>(
      'button[aria-label*="close" i], button[data-close], button',
    );
    if (closeBtn && /close|cancel|dismiss|×/i.test(`${closeBtn.textContent ?? ""} ${closeBtn.getAttribute("aria-label") ?? ""}`)) {
      closeBtn.click();
    } else {
      dialog.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    }
    dismissed += 1;
  }
  return dismissed;
}

// --- Built-in Frontend Tool: manage_popups ---
export const MANAGE_POPUPS_TOOL = registerAssistantTool<{
  action?: "disable" | "enable" | "dismiss";
}>({
  name: "manage_popups",
  description:
    "Disables or enables assistant/notification popups, or dismisses any open dialogs and toast notifications.",
  roles: ROLES,
  danger: false,
  kind: "FRONTEND",
  captureSnapshot: () => ({
    popupsDisabled: !getNotificationPopupsEnabled(),
  }),
  revert: (beforeState) => {
    const wasDisabled = Boolean(beforeState.popupsDisabled);
    setNotificationPopupsEnabled(!wasDisabled);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(
        POPUPS_DISABLED_STORAGE_KEY,
        wasDisabled ? "true" : "false",
      );
      window.dispatchEvent(new Event(POPUPS_PREFERENCE_EVENT));
    }
    return {
      text: `Restored popups to ${wasDisabled ? "disabled" : "enabled"}.`,
      mood: "ok",
    };
  },
  execute: (args) => {
    const action = args.action ?? "disable";
    if (action === "dismiss") {
      dismissOpenPopups();
      return { text: "Dismissed open popups.", mood: "ok" };
    }

    const disable = action === "disable";
    setNotificationPopupsEnabled(!disable);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(
        POPUPS_DISABLED_STORAGE_KEY,
        disable ? "true" : "false",
      );
      window.dispatchEvent(new Event(POPUPS_PREFERENCE_EVENT));
    }
    if (disable) {
      dismissOpenPopups();
    }
    return {
      text: disable
        ? "Disabled notification and assistant popups."
        : "Enabled notification and assistant popups.",
      mood: "ok",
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
      confirmVariant: toolCall.confirmation.confirmVariant ?? "destructive",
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

export type SequentialToolOutcome =
  | { status: "executed"; reply?: AssistantReply }
  | { status: "forbidden"; reply: AssistantReply }
  | {
      status: "needs_confirmation";
      toolCall: AssistantToolCallDescriptor;
      confirmation: AssistantToolConfirmation;
      remainingCalls: AssistantToolCallDescriptor[];
      completedReplies: AssistantReply[];
    };

/**
 * Executes a list of assistant tool calls sequentially, updating `pathname` /
 * `palette` in rolling context across steps and pausing if any step requires
 * user confirmation.
 */
export async function executeToolCallsSequentially(
  calls: readonly AssistantToolCallDescriptor[],
  context: AssistantToolContext,
): Promise<SequentialToolOutcome> {
  const completedReplies: AssistantReply[] = [];
  let rollingContext: AssistantToolContext = { ...context };

  for (let i = 0; i < calls.length; i += 1) {
    const call = calls[i];
    const outcome = await evaluateAssistantToolCall(call, rollingContext);

    if (outcome.status === "forbidden") {
      return { status: "forbidden", reply: outcome.reply };
    }

    if (outcome.status === "needs_confirmation") {
      return {
        status: "needs_confirmation",
        toolCall: outcome.toolCall,
        confirmation: outcome.confirmation,
        remainingCalls: calls.slice(i + 1),
        completedReplies,
      };
    }

    if (outcome.reply) {
      completedReplies.push(outcome.reply);
    }

    if (call.toolName === "change_theme" && isPaletteId(String(call.args?.theme))) {
      rollingContext = {
        ...rollingContext,
        palette: String(call.args.theme) as PaletteId,
      };
    } else if (
      (call.toolName === "navigate_to_page" && typeof call.args?.to === "string") ||
      ((call.toolName === "filter_page" || call.toolName === "type_in_textbox") &&
        typeof call.args?.page === "string")
    ) {
      const nextPath = String(call.args.to ?? call.args.page);
      rollingContext = { ...rollingContext, pathname: nextPath };
    }
  }

  if (completedReplies.length === 0) {
    return { status: "executed" };
  }

  const combinedText = completedReplies.map((r) => r.text).join(" ");
  const lastLink = [...completedReplies].reverse().find((r) => r.link)?.link;
  const lastRevert = [...completedReplies].reverse().find((r) => r.revert)?.revert;
  const worstMood = completedReplies.some((r) => r.mood === "bad")
    ? "bad"
    : completedReplies.some((r) => r.mood === "ok")
      ? "ok"
      : "plain";

  return {
    status: "executed",
    reply: {
      text: combinedText,
      mood: worstMood,
      ...(lastLink ? { link: lastLink } : {}),
      ...(lastRevert ? { revert: lastRevert } : {}),
    },
  };
}
