import { isRole, type AuthUser } from "@/lib/auth-types";

const TOKEN_KEY = "jadwal.token";
const USER_KEY = "jadwal.user";

export interface Session {
  token: string;
  user: AuthUser;
}

function isAuthUser(value: unknown): value is AuthUser {
  if (typeof value !== "object" || value === null) return false;
  const user = value as Record<string, unknown>;
  return (
    typeof user.id === "string" &&
    typeof user.email === "string" &&
    typeof user.fullName === "string" &&
    isRole(user.role)
  );
}

export function readSession(): Session | null {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const user: unknown = JSON.parse(localStorage.getItem(USER_KEY) ?? "null");
    if (token && isAuthUser(user)) {
      return { token, user };
    }
  } catch {
    // Corrupt or blocked storage: treat as logged out.
  }
  return null;
}

export function writeSession({ token, user }: Session) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Storage blocked: the session still works until the tab closes.
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    // Nothing to clear.
  }
}

const LAST_LOGOUT_PREFIX = "jadwal.lastLogout_";
const TOASTED_PREFIX = "jadwal.toasted_";

export function recordLastLogout(userId: string) {
  try {
    localStorage.setItem(
      `${LAST_LOGOUT_PREFIX}${userId}`,
      new Date().toISOString(),
    );
    sessionStorage.removeItem(`${TOASTED_PREFIX}${userId}`);
  } catch {
    // Storage blocked.
  }
}

export function getLastLogout(userId: string): Date | null {
  try {
    const raw = localStorage.getItem(`${LAST_LOGOUT_PREFIX}${userId}`);
    if (!raw) return null;
    const date = new Date(raw);
    return Number.isNaN(date.getTime()) ? null : date;
  } catch {
    return null;
  }
}

export function hasBeenToastedInSession(
  userId: string,
  notificationId: string,
): boolean {
  try {
    const raw = sessionStorage.getItem(`${TOASTED_PREFIX}${userId}`);
    if (!raw) return false;
    const ids: string[] = JSON.parse(raw);
    return Array.isArray(ids) && ids.includes(notificationId);
  } catch {
    return false;
  }
}

export function markAsToastedInSession(userId: string, notificationId: string) {
  try {
    const raw = sessionStorage.getItem(`${TOASTED_PREFIX}${userId}`);
    const ids: string[] = raw ? JSON.parse(raw) : [];
    if (!ids.includes(notificationId)) {
      ids.push(notificationId);
      sessionStorage.setItem(`${TOASTED_PREFIX}${userId}`, JSON.stringify(ids));
    }
  } catch {
    // Storage blocked.
  }
}
