import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MySchedulePage } from "@/pages/MySchedulePage";
import { SlotChangeRequestsPanel } from "@/features/schedule/components/SlotChangeRequestsPanel";
import { SwapRequestsPanel } from "@/features/schedule/components/SwapRequestsPanel";
import type { SlotChangeStatus } from "@/features/schedule/types";
import { fetchMock, reply, record, listing } from "./requestFixtures";

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    token: "student-token",
    user: { role: "STUDENT", studentProfile: { studentType: "ADVISING" } },
  }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/features/schedule/hooks/useMySchedule", () => ({
  useMySchedule: () => ({ state: { status: "empty" }, reload: vi.fn() }),
}));
vi.mock("@/features/schedule/components/ScheduleExportActions", () => ({
  ScheduleExportActions: () => null,
}));
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

describe("REQ 41 / 42 slot-change history", () => {
  it("renders all four statuses, dates, course and slot details, responses, and approved replacement", async () => {
    fetchMock.mockResolvedValue(
      reply(
        listing(
          ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"].map((status) =>
            record(status as SlotChangeStatus),
          ),
        ),
      ),
    );
    render(<SlotChangeRequestsPanel onChanged={vi.fn()} />);
    expect(screen.getByRole("status").textContent).toContain(
      "Loading slot-change requests",
    );
    await screen.findByText("Pending");
    const badges = ["Pending", "Approved", "Rejected", "Withdrawn"].map(
      (label) => screen.getByText(label),
    );
    expect(new Set(badges.map((badge) => badge.className)).size).toBe(4);
    expect(
      screen.getAllByRole("heading", { name: "CS101 · Computer Science" }),
    ).toHaveLength(4);
    expect(
      document.querySelectorAll('time[datetime="2026-11-18T10:30:00.000Z"]'),
    ).toHaveLength(4);
    expect(screen.getAllByText("Prefer Tuesday")).toHaveLength(4);
    expect(
      screen.getAllByText("Group 1 · Monday, 09:00-10:00 · C1"),
    ).toHaveLength(4);
    expect(screen.getByText("Tuesday approved")).toBeTruthy();
    expect(screen.getByText("Keep the current lecture")).toBeTruthy();
    expect(
      screen.getByText("Group 2 · Tuesday, 09:00-10:00 · C2"),
    ).toBeTruthy();
    expect(
      screen.getAllByRole("button", { name: "Withdraw request" }),
    ).toHaveLength(1);
    expect(
      screen.queryByRole("button", { name: "Request slot change" }),
    ).toBeNull();
  });

  it("shows the empty state without a current schedule", async () => {
    fetchMock.mockResolvedValue(reply(listing([])));
    render(<SlotChangeRequestsPanel onChanged={vi.fn()} />);
    expect(
      await screen.findByText(
        "You have no submitted slot-change requests yet.",
      ),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Withdraw request" }),
    ).toBeNull();
  });

  it("keeps history available on My Schedule when no current schedule exists", async () => {
    fetchMock.mockResolvedValue(reply(listing([record("WITHDRAWN")])));
    render(<MySchedulePage />);
    expect(
      screen.getByRole("heading", { name: "No schedule yet" }),
    ).toBeTruthy();
    expect(await screen.findByText("Withdrawn")).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "CS101 · Computer Science" }),
    ).toBeTruthy();
  });

  it("handles an old request whose course or slot is no longer available", async () => {
    fetchMock.mockResolvedValue(
      reply(
        listing([{ ...record("WITHDRAWN"), course: null, currentSlot: null }]),
      ),
    );
    render(<SlotChangeRequestsPanel onChanged={vi.fn()} />);
    expect(await screen.findByText("Course unavailable")).toBeTruthy();
    expect(screen.getByText("Slot no longer available")).toBeTruthy();
  });

  it("provides a visible loading error and retry action", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    fetchMock.mockResolvedValue(reply(listing([])));
    render(<SlotChangeRequestsPanel onChanged={vi.fn()} />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByText(
        "You have no submitted slot-change requests yet.",
      ),
    ).toBeTruthy();
  });

  it("refreshes latest staff responses without reloading the page", async () => {
    fetchMock.mockResolvedValueOnce(reply(listing([record("PENDING")])));
    fetchMock.mockResolvedValue(reply(listing([record("APPROVED")])));
    render(<SlotChangeRequestsPanel onChanged={vi.fn()} />);
    await screen.findByText("Pending");
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Refresh requests" }));
    expect(await screen.findByText("Tuesday approved")).toBeTruthy();
    expect(screen.getByText("Approved")).toBeTruthy();
    expect(screen.queryByText("Pending")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Withdraw request" }),
    ).toBeNull();
  });

  it("updates the list after a confirmed pending withdrawal", async () => {
    let withdrawn = false;
    fetchMock.mockImplementation(async (_url, options) => {
      if (options?.method === "POST") {
        withdrawn = true;
        return reply({ status: "WITHDRAWN" });
      }
      return reply(listing([record(withdrawn ? "WITHDRAWN" : "PENDING")]));
    });
    const changed = vi.fn();
    const user = userEvent.setup();
    render(<SlotChangeRequestsPanel onChanged={changed} />);
    await screen.findByText("Pending");
    await user.click(screen.getByRole("button", { name: "Withdraw request" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Withdraw request",
      }),
    );
    expect(await screen.findByText("Withdrawn")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Withdraw request" }),
    ).toBeNull();
    expect(changed).toHaveBeenCalledTimes(1);
  });
});

it("REQ 39 offers withdrawal only for an Open swap and refreshes history after confirmation", async () => {
  const snapshot = {
    groupNumber: 1,
    tutorialNumber: 1,
    tutorial: "1",
    courses: [],
    week: {
      SATURDAY: [],
      SUNDAY: [],
      MONDAY: [],
      TUESDAY: [],
      WEDNESDAY: [],
      THURSDAY: [],
      FRIDAY: [],
    },
    daysOff: [],
  };
  let withdrawn = false;
  fetchMock.mockImplementation(async (url, options) => {
    if (options?.method === "POST") {
      withdrawn = true;
      return reply({ status: "WITHDRAWN" });
    }
    if (String(url).endsWith("/context"))
      return reply({
        swapDeadline: "2026-12-31",
        canSubmit: false,
        current: snapshot,
        eligibleTutorials: [],
      });
    if (String(url).endsWith("/open")) return reply([]);
    return reply(
      ["OPEN", "COMPLETED", "EXPIRED", "WITHDRAWN"].map((status, index) => ({
        id: `swap-${index}`,
        status: status === "OPEN" && withdrawn ? "DELETED" : status,
        current: snapshot,
        desiredTutorials: [2],
      })),
    );
  });
  const changed = vi.fn();
  const user = userEvent.setup();
  render(<SwapRequestsPanel onChanged={changed} />);
  const button = await screen.findByRole("button", {
    name: "Delete request",
  });
  expect(
    screen.getAllByRole("button", { name: "Delete request" }),
  ).toHaveLength(1);
  await user.click(button);
  await user.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "Delete request",
    }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: "Delete request" })).toBeNull(),
  );
  await user.click(screen.getByRole("button", { name: /^History/ }));
  expect(screen.getByText("Deleted Request")).toBeTruthy();
  expect(screen.getByText("Withdrawn")).toBeTruthy();
  expect(changed).toHaveBeenCalledTimes(1);
});
