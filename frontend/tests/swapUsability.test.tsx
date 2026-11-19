import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { SwapRequestsPanel } from "@/features/schedule/components/SwapRequestsPanel";
import { fetchMock, reply } from "./requestFixtures";

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ token: "student-token" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const snapshot = {
  groupNumber: 1,
  courses: [],
  daysOff: [],
  week: {
    SATURDAY: [],
    SUNDAY: [],
    MONDAY: [],
    TUESDAY: [],
    WEDNESDAY: [],
    THURSDAY: [],
    FRIDAY: [],
  },
};
const peer = {
  id: "peer-request",
  status: "OPEN",
  current: { ...snapshot, groupNumber: 2 },
  desiredGroups: [1],
};
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

it("reviews, cancels, and then confirms a matching swap before sending the completion API request", async () => {
  let completed = false;
  fetchMock.mockImplementation(async (url, options) => {
    if (options?.method === "POST") {
      completed = true;
      return reply({ status: "COMPLETED" });
    }
    if (String(url).endsWith("/context"))
      return reply({
        current: snapshot,
        swapDeadline: "2026-12-31",
        canSubmit: true,
        eligibleGroups: [2],
      });
    if (String(url).endsWith("/open")) return reply(completed ? [] : [peer]);
    return reply(completed ? [{ ...peer, status: "COMPLETED" }] : []);
  });
  const user = userEvent.setup();
  const changed = vi.fn();
  render(<SwapRequestsPanel onChanged={changed} />);
  await user.click(await screen.findByRole("button", { name: "Review swap" }));
  expect(screen.getByRole("dialog").textContent).toContain(
    "Swap group 1 for group 2?",
  );
  expect(completed).toBe(false);
  await user.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "Keep my schedule",
    }),
  );
  expect(completed).toBe(false);
  await user.click(screen.getByRole("button", { name: "Review swap" }));
  await user.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "Confirm swap",
    }),
  );
  await screen.findByRole("heading", { name: "My swap history" });
  const post = fetchMock.mock.calls.find(
    ([, options]) => options?.method === "POST",
  );
  expect(String(post?.[0])).toContain("/swap-requests/peer-request/complete");
  expect(changed).toHaveBeenCalledTimes(1);
});

it("sends the selected groups and then leads with the active request instead of the creation form", async () => {
  let sent = false;
  fetchMock.mockImplementation(async (url, options) => {
    if (options?.method === "POST") {
      sent = true;
      return reply({ id: "mine" });
    }
    if (String(url).endsWith("/context"))
      return reply({
        current: snapshot,
        swapDeadline: "2026-12-31",
        canSubmit: true,
        eligibleGroups: [2, 3],
      });
    if (String(url).endsWith("/open")) return reply([]);
    return reply(
      sent
        ? [{ ...peer, id: "mine", current: snapshot, desiredGroups: [2, 3] }]
        : [],
    );
  });
  const user = userEvent.setup();
  render(<SwapRequestsPanel />);
  await user.click(await screen.findByRole("checkbox", { name: "Group 2" }));
  await user.click(screen.getByRole("checkbox", { name: "Group 3" }));
  await user.click(screen.getByRole("button", { name: "Send swap request" }));
  await screen.findByRole("heading", { name: "Your request is open" });
  expect(
    screen.queryByRole("button", { name: "Send swap request" }),
  ).toBeNull();
  const post = fetchMock.mock.calls.find(
    ([, options]) => options?.method === "POST",
  );
  expect(JSON.parse(String(post?.[1]?.body))).toEqual({
    desiredGroups: [2, 3],
  });
  await user.click(screen.getByRole("button", { name: /^Available swaps/ }));
  expect(screen.getByText("No matching swaps right now")).toBeTruthy();
});

it("keeps an open request withdrawable even when current-schedule context fails", async () => {
  fetchMock.mockImplementation(async (url) => {
    if (String(url).endsWith("/context"))
      return new Response(JSON.stringify({ message: "Schedule unavailable" }), {
        status: 503,
      });
    if (String(url).endsWith("/open")) return reply([]);
    return reply([{ ...peer, id: "mine", current: snapshot }]);
  });
  render(<SwapRequestsPanel />);
  expect(
    await screen.findByRole("button", { name: "Withdraw request" }),
  ).toBeTruthy();
});

it("reports failed swap confirmation without recording a successful change", async () => {
  fetchMock.mockImplementation(async (url, options) => {
    if (options?.method === "POST")
      return new Response(
        JSON.stringify({ message: "This request is no longer eligible." }),
        { status: 409 },
      );
    if (String(url).endsWith("/context"))
      return reply({
        current: snapshot,
        swapDeadline: "2026-12-31",
        canSubmit: true,
        eligibleGroups: [2],
      });
    return reply(String(url).endsWith("/open") ? [peer] : []);
  });
  const user = userEvent.setup();
  const changed = vi.fn();
  render(<SwapRequestsPanel onChanged={changed} />);
  await user.click(await screen.findByRole("button", { name: "Review swap" }));
  await user.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "Confirm swap",
    }),
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(changed).not.toHaveBeenCalled();
});
