import * as React from "react";

import type { GeneratedPlan } from "./types";

/**
 * Demo mode keeps its generated schedules in this browser only (localStorage): nothing here is sent to the
 * database, so these schedules can't be assigned to a student or published.
 */
const KEY = "jadwal.scheduleDemo";

interface DemoState {
  isOn: boolean;
  plans: GeneratedPlan[];
}

function read(): DemoState {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return JSON.parse(saved) as DemoState;
  } catch {
    // Unreadable or blocked storage: start with no demo schedules.
  }
  return { isOn: false, plans: [] };
}

let state = read();
const listeners = new Set<() => void>();

function write(next: DemoState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: the demo still works until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

export const setDemoMode = (isOn: boolean) => write({ ...state, isOn });
export const addDemoPlan = (plan: GeneratedPlan) =>
  write({ ...state, plans: [...state.plans, plan] });
export const deleteAllDemoPlans = () => write({ ...state, plans: [] });

/** Whether demo mode is on and the demo schedules generated so far, shared by every page. */
export function useDemoSchedules() {
  return React.useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}
