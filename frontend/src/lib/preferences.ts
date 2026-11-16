import * as React from "react";
import { toast } from "sonner";

export type SidebarMode = "auto" | "extended" | "minimized";

export const SIDEBAR_STORAGE_KEY = "jadwal-sidebar-mode";
export const NOTIFICATION_POPUPS_STORAGE_KEY = "jadwal-notification-popups";
const PREFERENCES_CHANGED_EVENT = "jadwal:preferences-changed";

export function getSidebarMode(): SidebarMode {
  try {
    const stored = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (stored === "auto" || stored === "extended" || stored === "minimized") {
      return stored;
    }
  } catch {
    // Ignore blocked storage
  }
  return "auto";
}

export function setSidebarMode(next: SidebarMode): void {
  try {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, next);
  } catch {
    // Ignore blocked storage
  }
  window.dispatchEvent(new Event(PREFERENCES_CHANGED_EVENT));
}

export function cycleSidebarMode(): SidebarMode {
  const prev = getSidebarMode();
  const next: SidebarMode =
    prev === "auto"
      ? "extended"
      : prev === "extended"
        ? "minimized"
        : "auto";
  setSidebarMode(next);
  return next;
}

export function useSidebarMode() {
  const [mode, setModeState] = React.useState<SidebarMode>(getSidebarMode);

  React.useEffect(() => {
    const handleSync = () => {
      setModeState(getSidebarMode());
    };
    window.addEventListener(PREFERENCES_CHANGED_EVENT, handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener(PREFERENCES_CHANGED_EVENT, handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  const cycleMode = React.useCallback(() => {
    const next = cycleSidebarMode();
    setModeState(next);
  }, []);

  const setMode = React.useCallback((next: SidebarMode) => {
    setSidebarMode(next);
    setModeState(next);
  }, []);

  return { mode, setMode, cycleMode };
}

export function getNotificationPopupsEnabled(): boolean {
  try {
    const stored = localStorage.getItem(NOTIFICATION_POPUPS_STORAGE_KEY);
    if (stored === "false") return false;
    if (stored === "true") return true;
  } catch {
    // Ignore blocked storage
  }
  return true;
}

export function setNotificationPopupsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(NOTIFICATION_POPUPS_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore blocked storage
  }
  if (!enabled) {
    toast.dismiss();
  }
  window.dispatchEvent(new Event(PREFERENCES_CHANGED_EVENT));
}

export function toggleNotificationPopups(): boolean {
  const next = !getNotificationPopupsEnabled();
  setNotificationPopupsEnabled(next);
  return next;
}

export function useNotificationPopups() {
  const [enabled, setEnabledState] = React.useState<boolean>(
    getNotificationPopupsEnabled,
  );

  React.useEffect(() => {
    const handleSync = () => {
      setEnabledState(getNotificationPopupsEnabled());
    };
    window.addEventListener(PREFERENCES_CHANGED_EVENT, handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener(PREFERENCES_CHANGED_EVENT, handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  const toggle = React.useCallback(() => {
    const next = toggleNotificationPopups();
    setEnabledState(next);
  }, []);

  const setEnabled = React.useCallback((next: boolean) => {
    setNotificationPopupsEnabled(next);
    setEnabledState(next);
  }, []);

  return { enabled, setEnabled, toggle };
}
