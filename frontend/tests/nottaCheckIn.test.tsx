import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { MemoryRouter } from "react-router";

import { SpeechBubble } from "@/features/assistant/components/SpeechBubble";
import {
  CHECK_IN_QUESTION,
  checkInReply,
  classLine,
  daysUntil,
  deadlineLine,
  glanceReply,
  rankCounts,
  studentNext,
} from "@/features/assistant/glance";
import type { ChatEntry } from "@/features/assistant/types";
import type { ScheduleView, UpcomingSession } from "@/features/schedule";
import type { TermDates } from "@/features/student-dashboard";

// Saturday 12 December 2026, 6 pm local time.
const NOW = new Date(2026, 11, 12, 18, 0);

const TERM: TermDates = {
  academicYear: "2026-2027",
  season: "WINTER",
  teachingStart: "2026-09-20T00:00:00.000Z",
  teachingEnd: "2027-01-07T00:00:00.000Z",
  advisingDeadline: "2026-12-25T00:00:00.000Z",
  swapDeadline: "2026-12-10T00:00:00.000Z",
};

const session = {
  day: "MONDAY",
  startTime: "08:15",
  endTime: "09:45",
  courseCode: "CSEN 505",
  courseName: "Digital System Design",
  room: "H3",
  type: "LECTURE",
};

const upcoming = (overrides: Partial<UpcomingSession>) =>
  ({
    session,
    daysAhead: 2,
    isNow: false,
    date: new Date(2026, 11, 14),
    ...overrides,
  }) as UpcomingSession;

describe("No'ta's glance: deadlines and classes", () => {
  it("counts calendar days to a stored date", () => {
    expect(daysUntil("2026-12-25T00:00:00.000Z", NOW)).toBe(13);
    expect(daysUntil("2026-12-12T00:00:00.000Z", NOW)).toBe(0);
  });

  it("says how long until a deadline, and nothing once it's passed", () => {
    expect(deadlineLine("Advising", TERM.advisingDeadline, NOW)).toEqual({
      heading: "Next deadline",
      text: "Advising closes in 13 days",
      detail: "Fri 25 Dec",
    });
    expect(deadlineLine("Advising", "2026-12-13", NOW)?.text).toBe("Advising closes tomorrow");
    expect(deadlineLine("Swapping", TERM.swapDeadline, NOW)).toBeNull();
    expect(deadlineLine("Advising", undefined, NOW)).toBeNull();
  });

  it("names the next class, when it is and how to find the room", () => {
    expect(classLine(upcoming({}))).toEqual({
      heading: "Up next",
      text: "CSEN 505 · H3",
      detail: "Mon, 8:15 am",
      link: { label: "Find room H3", to: expect.stringContaining("H3") },
    });
    expect(classLine(upcoming({ daysAhead: 1 })).detail).toBe("Tomorrow, 8:15 am");
    expect(classLine(upcoming({ daysAhead: 0, isNow: true })).detail).toBe("Now, until 9:45 am");
  });

  it("falls back to a student's deadline when no class is coming", () => {
    const empty = { week: {} } as unknown as ScheduleView;
    expect(studentNext(TERM, empty, "ADVISING", NOW)?.text).toBe("Advising closes in 13 days");
    expect(studentNext(TERM, null, "NORMAL", NOW)).toBeNull();
  });

  it("shows the next class during teaching weeks", () => {
    const week = { week: { MONDAY: [session] } } as unknown as ScheduleView;
    expect(studentNext(TERM, week, "NORMAL", NOW)?.text).toBe("CSEN 505 · H3");
  });

  it("puts the busiest queues first and drops empty ones", () => {
    const ranked = rankCounts([
      { id: "a", label: "course removals", count: 3, to: "/a" },
      { id: "b", label: "slot changes", count: 0, to: "/b" },
      { id: "c", label: "unassigned students", count: 4, to: "/c" },
      { id: "d", label: "graduation plans", count: 1, to: "/d" },
      { id: "e", label: "extra-hours requests", count: 2, to: "/e" },
      { id: "f", label: "other", count: 1, to: "/f" },
    ]);
    expect(ranked.map((i) => i.id)).toEqual(["c", "a", "e", "d"]);
  });
});

describe("No'ta's check-in reply", () => {
  it("lists staff queues with a link to each, then the deadline", () => {
    const reply = glanceReply({
      items: [
        { id: "unassigned", label: "unassigned students", count: 4, to: "/coordinator/students?x=1" },
        { id: "removals", label: "course removals", count: 3, to: "/coordinator/removal-requests?status=PENDING" },
      ],
      next: deadlineLine("Advising", TERM.advisingDeadline, NOW),
    });
    expect(reply.text).toBe(
      "Here's what needs you:\n\n- **4** unassigned students\n- **3** course removals\n\nAdvising closes in 13 days (Fri 25 Dec).",
    );
    expect(reply.links).toEqual([
      { label: "Unassigned students", to: "/coordinator/students?x=1" },
      { label: "Course removals", to: "/coordinator/removal-requests?status=PENDING" },
    ]);
  });

  it("says when nothing needs a student and offers to find their next room", () => {
    const reply = glanceReply({ items: [], next: classLine(upcoming({})) });
    expect(reply.text).toBe(
      "Nothing needs you right now.\n\nYour next class is **CSEN 505 · H3**: Mon, 8:15 am.",
    );
    expect(reply.links).toEqual([{ label: "Find room H3", to: expect.stringContaining("H3") }]);
  });

  it("asks with Yes and No thanks under the latest reply only", async () => {
    const onCheckIn = vi.fn();
    const entries: ChatEntry[] = [
      { id: 1, question: null, reply: checkInReply() },
    ];
    const { rerender } = render(
      <MemoryRouter>
        <SpeechBubble entries={entries} revealed={CHECK_IN_QUESTION.length} isThinking={false} onLinkClick={() => {}} onCheckIn={onCheckIn} />
      </MemoryRouter>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Yes, check" }));
    expect(onCheckIn).toHaveBeenCalledWith(true);
    await userEvent.click(screen.getByRole("button", { name: "No thanks" }));
    expect(onCheckIn).toHaveBeenCalledWith(false);

    const answered: ChatEntry[] = [
      ...entries,
      { id: 2, question: "No thanks", reply: { text: "Okay!", mood: "plain" } },
    ];
    rerender(
      <MemoryRouter>
        <SpeechBubble entries={answered} revealed={6} isThinking={false} onLinkClick={() => {}} onCheckIn={onCheckIn} />
      </MemoryRouter>,
    );
    expect(screen.queryByRole("button", { name: "Yes, check" })).toBeNull();
  });
});
