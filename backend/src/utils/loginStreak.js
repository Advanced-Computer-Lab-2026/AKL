/**
 * @file loginStreak.js
 * @description Consecutive-day successful login streak calculation in the
 * university's timezone. Pure date helpers + DB-ready state transitions.
 */

const env = require("../config/env");

/**
 * Formats `date` as "YYYY-MM-DD" in `timeZone` (defaults to the university timezone).
 *
 * @param {Date} [date]
 * @param {string} [timeZone]
 * @returns {string}
 */
const dayKey = (date = new Date(), timeZone = env.universityTimezone) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const byType = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${byType.year}-${byType.month}-${byType.day}`;
};

/**
 * Shifts a "YYYY-MM-DD" calendar day by `deltaDays`.
 *
 * @param {string} dateOnly
 * @param {number} deltaDays
 * @returns {string}
 */
const shiftDay = (dateOnly, deltaDays) => {
  const [year, month, day] = dateOnly.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + deltaDays))
    .toISOString()
    .slice(0, 10);
};

/**
 * Current active streak for read endpoints: keeps the stored count when the
 * student logged in today or yesterday, and falls back to 0 once a day was missed.
 *
 * @param {{ loginStreak?: number, lastLoginDate?: string | null }} [profile]
 * @param {Date} [now]
 * @param {string} [timeZone]
 * @returns {number}
 */
const effectiveLoginStreak = (
  profile,
  now = new Date(),
  timeZone = env.universityTimezone,
) => {
  const streak = profile?.loginStreak ?? 0;
  const lastLoginDate = profile?.lastLoginDate;
  if (streak <= 0 || !lastLoginDate) return 0;

  const today = dayKey(now, timeZone);
  const yesterday = shiftDay(today, -1);
  return lastLoginDate === today || lastLoginDate === yesterday ? streak : 0;
};

/**
 * Computes the updated streak after a successful login.
 *
 * @param {{ loginStreak?: number, lastLoginDate?: string | null }} [profile]
 * @param {Date} [now]
 * @param {string} [timeZone]
 * @returns {{ loginStreak: number, lastLoginDate: string, changed: boolean }}
 */
const nextLoginStreakState = (
  profile,
  now = new Date(),
  timeZone = env.universityTimezone,
) => {
  const current = profile?.loginStreak ?? 0;
  const lastLoginDate = profile?.lastLoginDate ?? null;
  const today = dayKey(now, timeZone);
  const yesterday = shiftDay(today, -1);

  if (lastLoginDate === today) {
    const next = Math.max(current, 1);
    return {
      loginStreak: next,
      lastLoginDate: today,
      changed: next !== current,
    };
  }

  if (lastLoginDate === yesterday && current > 0) {
    return {
      loginStreak: current + 1,
      lastLoginDate: today,
      changed: true,
    };
  }

  return {
    loginStreak: 1,
    lastLoginDate: today,
    changed: true,
  };
};

module.exports = {
  dayKey,
  shiftDay,
  effectiveLoginStreak,
  nextLoginStreakState,
};
