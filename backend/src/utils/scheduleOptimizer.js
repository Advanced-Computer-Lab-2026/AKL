/**
 * @file scheduleOptimizer.js
 * @description Picks slots for a week with as few gaps as possible. Pure functions, no database.
 *
 * A "gap" is idle time between two classes of the same day. Slots 15-30 minutes apart count as
 * back-to-back (that is the break between two periods), anything longer is a gap measured in periods.
 * The cost of a week is gaps first, then the number of days used, so classes stick together on few days.
 */

const { toMinutes } = require("../services/scheduleEntry.service");

/** A schedule entry holds at most two slots of a type (ScheduleEntry.*Slot2). */
const MAX_SLOTS_PER_TYPE = 2;
/** How many slots of a type a course needs: one slot covers 2-3 weekly hours (4-5 hours = two). */
const slotsNeeded = (hours) => Math.min(Math.floor((hours ?? 0) / 2), MAX_SLOTS_PER_TYPE);

const BACK_TO_BACK_MINUTES = 30;
const PERIOD_MINUTES = 105; // 90-minute class + 15-minute break
const GAP_WEIGHT = 10;
const BEAM_WIDTH = 60;

/** Idle periods between two same-day classes; 0 when they are back to back. */
const gapPeriods = (idleMinutes) =>
  idleMinutes > BACK_TO_BACK_MINUTES ? Math.max(1, Math.floor((idleMinutes + 15) / PERIOD_MINUTES)) : 0;

/**
 * @param {{ day: string, startTime: string, endTime: string }[]} slots
 * @returns {{ gaps: number, days: number }} Idle periods in the week and days with at least one class.
 */
const weekStats = (slots) => {
  const byDay = new Map();
  for (const slot of slots) byDay.set(slot.day, [...(byDay.get(slot.day) ?? []), slot]);
  let gaps = 0;
  for (const day of byDay.values()) {
    const sorted = [...day].sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));
    for (let i = 1; i < sorted.length; i += 1) {
      gaps += gapPeriods(toMinutes(sorted[i].startTime) - toMinutes(sorted[i - 1].endTime));
    }
  }
  return { gaps, days: byDay.size };
};

/** Idle periods in one day's sorted `[start, end]` minute intervals. */
const dayGaps = (intervals) => {
  let gaps = 0;
  for (let i = 1; i < intervals.length; i += 1) gaps += gapPeriods(intervals[i][0] - intervals[i - 1][1]);
  return gaps;
};

/** A week as per-day sorted minute intervals, with its idle periods, so a pick is added without rescanning. */
const emptyWeek = () => ({ days: new Map(), gaps: 0 });
const clashesWith = (week, day, start, end) =>
  (week.days.get(day) ?? []).some(([s, e]) => start < e && s < end);
const withSlot = (week, day, start, end) => {
  const before = week.days.get(day) ?? [];
  const after = [...before, [start, end]].sort((a, b) => a[0] - b[0]);
  const days = new Map(week.days).set(day, after);
  return { days, gaps: week.gaps - dayGaps(before) + dayGaps(after) };
};
const costOf = (week) => week.gaps * GAP_WEIGHT + week.days.size;

/**
 * Chooses `need` distinct slots from each item's candidates so that nothing clashes (with each other or
 * with `fixed`) and the week has the lowest cost.
 *
 * ponytail: beam search, so the result is very good but not guaranteed optimal; widen BEAM_WIDTH or
 * switch to branch-and-bound if a case turns out visibly worse than a hand-made week.
 *
 * @param {{ need: number, candidates: { id: any, day: string, startTime: string, endTime: string }[] }[]} items
 * @param {{ day: string, startTime: string, endTime: string }[]} [fixed] - Slots already in the week.
 * @returns {Object[][] | null} Per item (same order), its chosen slots; null when no clash-free week exists.
 */
const optimize = (items, fixed = []) => {
  // Fewest candidates first: the most constrained items are placed while there is still room.
  const order = items.map((_, i) => i).sort((a, b) => items[a].candidates.length - items[b].candidates.length);

  const minutes = (slot) => [toMinutes(slot.startTime), toMinutes(slot.endTime)];
  const timed = items.map((item) => item.candidates.map((slot) => [slot, ...minutes(slot)]));
  const start = fixed.reduce((week, slot) => withSlot(week, slot.day, ...minutes(slot)), emptyWeek());

  let beam = [{ week: start, picks: items.map(() => []), lastIndex: items.map(() => -1), cost: costOf(start) }];
  for (const i of order) {
    for (let n = 0; n < items[i].need; n += 1) {
      const next = [];
      for (const state of beam) {
        // A second slot of the same item must come later in the list, so each pair is tried once.
        for (let c = state.lastIndex[i] + 1; c < timed[i].length; c += 1) {
          const [slot, from, to] = timed[i][c];
          if (clashesWith(state.week, slot.day, from, to)) continue;
          const week = withSlot(state.week, slot.day, from, to);
          next.push({
            week,
            picks: state.picks.map((p, k) => (k === i ? [...p, slot] : p)),
            lastIndex: state.lastIndex.map((l, k) => (k === i ? c : l)),
            cost: costOf(week),
          });
        }
      }
      if (next.length === 0) return null;
      beam = next.sort((a, b) => a.cost - b.cost).slice(0, BEAM_WIDTH);
    }
  }
  return beam[0].picks;
};

module.exports = { optimize, weekStats, slotsNeeded };
