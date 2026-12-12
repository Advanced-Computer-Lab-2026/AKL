import { describe, expect, it } from "vitest";

import {
  emptyActivity,
  normalizeQuestion,
  pageFor,
  parseActivity,
  quickActionsFor,
  withQuestion,
  withVisit,
  type ActivityLog,
} from "@/features/assistant/activity";

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 11, 1);

const PAGES = [
  { label: "Dashboard", to: "/student" },
  { label: "My Schedule", to: "/student/schedule" },
  { label: "Courses", to: "/student/courses" },
  { label: "Financials", to: "/student/financials" },
  { label: "Profile", to: "/profile" },
];
const page = (to: string) => PAGES.find((p) => p.to === to)!;

function visit(log: ActivityLog, to: string, times: number, at = T0) {
  let next = log;
  for (let i = 0; i < times; i++) next = withVisit(next, page(to), at + i);
  return next;
}

function ask(log: ActivityLog, question: string, times: number, at = T0) {
  let next = log;
  for (let i = 0; i < times; i++) next = withQuestion(next, question, at + i);
  return next;
}

describe("No'ta's smart quick actions", () => {
  it("matches a path to its most specific page", () => {
    expect(pageFor("/student/schedule", PAGES)?.label).toBe("My Schedule");
    expect(pageFor("/student/courses/CSEN501", PAGES)?.label).toBe("Courses");
    expect(pageFor("/student", PAGES)?.label).toBe("Dashboard");
    expect(pageFor("/elsewhere", PAGES)).toBeNull();
  });

  it("suggests the pages opened most, not the one you are on", () => {
    let log = visit(emptyActivity(), "/student/courses", 5);
    log = visit(log, "/student/financials", 3);
    log = visit(log, "/profile", 1);

    const onCourses = quickActionsFor(log, PAGES, "/student/courses");
    expect(onCourses.fromActivity).toBe(true);
    expect(onCourses.actions.map((a) => a.label)).toEqual(["Financials", "Profile"]);

    const onDashboard = quickActionsFor(log, PAGES, "/student");
    expect(onDashboard.actions.map((a) => a.label)).toEqual(["Courses", "Financials"]);
  });

  it("lets old habits fade: recent visits outweigh many old ones", () => {
    let log = visit(emptyActivity(), "/student/courses", 4, T0);
    log = visit(log, "/student/financials", 2, T0 + 21 * DAY);
    const { actions } = quickActionsFor(log, PAGES, "/student");
    expect(actions[0]).toMatchObject({ kind: "open", label: "Financials" });
  });

  it("suggests the questions asked most often, not the latest one", () => {
    let log = ask(emptyActivity(), "Where is my schedule?", 4);
    log = ask(log, "What's my GPA?", 2);
    log = ask(log, "Do you like fries?", 1, T0 + DAY);

    const asks = quickActionsFor(log, PAGES, "/student").actions.filter(
      (a) => a.kind === "ask",
    );
    expect(asks.map((a) => a.label)).toEqual(["Where is my schedule?", "What's my GPA?"]);
  });

  it("never suggests a question asked only once", () => {
    const log = ask(emptyActivity(), "Do you like fries?", 1);
    expect(quickActionsFor(log, PAGES, "/student").actions.some((a) => a.kind === "ask")).toBe(false);
  });

  it("counts the same question however it is typed, keeping the latest wording", () => {
    let log = withQuestion(emptyActivity(), "where is my schedule?", T0);
    log = withQuestion(log, "  Where is my   schedule ", T0 + 1);
    expect(Object.keys(log.questions)).toEqual([normalizeQuestion("where is my schedule")]);
    const [entry] = Object.values(log.questions);
    expect(entry).toMatchObject({ count: 2, text: "Where is my   schedule" });
  });

  it("falls back to the user's first pages before there is any history", () => {
    const result = quickActionsFor(emptyActivity(), PAGES, "/student");
    expect(result.fromActivity).toBe(false);
    expect(result.actions.map((a) => a.label)).toEqual(["My Schedule", "Courses", "Financials"]);
  });

  it("treats unreadable or old-format saved activity as empty", () => {
    expect(parseActivity(null)).toEqual(emptyActivity());
    expect(parseActivity("not json")).toEqual(emptyActivity());
    expect(parseActivity('{"pages":{},"questions":[{"text":"hi","at":1}]}')).toEqual(emptyActivity());
  });
});
