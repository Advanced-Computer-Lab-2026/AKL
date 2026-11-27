import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { SwapRequestsPanel } from "@/features/schedule/components/SwapRequestsPanel";
import { publishScheduleUpdate } from "@/lib/scheduleUpdates";
import { fetchMock, reply } from "./requestFixtures";

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ token: "student-token" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const version = "a".repeat(64);
const snapshot = {
  groupNumber: 8,
  tutorialNumber: 3,
  tutorial: "3",
  courses: [
    { course: { id: "course", code: "CS101", name: "Computer Science" } },
  ],
  daysOff: [],
  week: {
    MONDAY: [
      {
        courseCode: "CS101",
        courseName: "Computer Science",
        type: "LECTURE",
        groupNumber: 8,
        day: "MONDAY",
        startTime: "08:00",
        endTime: "09:00",
        room: "L1",
      },
      {
        courseCode: "CS101",
        courseName: "Computer Science",
        type: "TUTORIAL",
        groupNumber: 3,
        day: "MONDAY",
        startTime: "10:00",
        endTime: "11:00",
        room: "T1",
      },
      {
        courseCode: "CS101",
        courseName: "Computer Science",
        type: "LAB",
        groupNumber: 8,
        day: "MONDAY",
        startTime: "12:00",
        endTime: "13:00",
        room: "B1",
      },
    ],
  },
};
const peer = {
  id: "peer-request",
  status: "OPEN",
  current: { ...snapshot, groupNumber: 9, tutorialNumber: 5, tutorial: "5" },
  desiredTutorials: [3],
  desiredTutorialAssignments: [{ groupNumber: 8, tutorialNumber: 3 }],
};
let completed: boolean,
  ignored: boolean,
  created: boolean,
  externallyChanged: boolean;
beforeEach(() => {
  completed = ignored = created = externallyChanged = false;
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockImplementation(async (url, options) => {
    const path = String(url);
    if (options?.method === "POST") {
      if (path.endsWith("/complete")) completed = true;
      else if (path.endsWith("/ignore")) ignored = true;
      else created = true;
      return reply({ status: "COMPLETED" });
    }
    const current =
      completed || externallyChanged
        ? { ...snapshot, groupNumber: 9, tutorialNumber: 5, tutorial: "5" }
        : snapshot;
    if (path.endsWith("/compare"))
      return reply({
        id: peer.id,
        mine: current,
        theirs: peer.current,
        comparisonVersion: version,
      });
    if (path.endsWith("/context"))
      return reply({
        current,
        swapDeadline: "2026-12-31",
        canSubmit: true,
        eligibleTutorials: [5, 7],
        eligibleTutorialGroups: [
          { groupNumber: 1, tutorials: [5] },
          { groupNumber: 2, tutorials: [7] },
        ],
      });
    if (path.endsWith("/open"))
      return reply(
        ignored
          ? []
          : completed || externallyChanged
            ? [
                {
                  ...peer,
                  id: "new-request",
                  current: { ...peer.current, tutorialNumber: 7 },
                  desiredTutorials: [5],
                  desiredTutorialAssignments: [
                    { groupNumber: 9, tutorialNumber: 5 },
                  ],
                },
              ]
            : [peer],
      );
    return reply(
      created
        ? [
            {
              ...peer,
              id: "mine",
              current: snapshot,
              desiredTutorials: [5, 7],
              desiredTutorialAssignments: [
                { groupNumber: 1, tutorialNumber: 5 },
                { groupNumber: 2, tutorialNumber: 7 },
              ],
            },
          ]
        : [],
    );
  });
});

it("opens anonymous side-by-side complete schedules and Cancel performs no mutation", async () => {
  const user = userEvent.setup();
  render(<SwapRequestsPanel />);
  await user.click(
    await screen.findByRole("button", { name: "Compare & Custom" }),
  );
  const dialog = within(screen.getByRole("dialog"));
  await dialog.findByRole("heading", { name: "My Schedule" });
  expect(
    dialog.getByRole("heading", { name: "Switcher's Schedule" }),
  ).toBeTruthy();
  expect(
    dialog.getByRole("region", { name: "My Schedule" }).textContent,
  ).toContain("Tutorial 3");
  expect(
    dialog.getByRole("region", { name: "My Schedule" }).textContent,
  ).toContain("Group 8");
  expect(
    dialog.getByRole("region", { name: "Switcher's Schedule" }).textContent,
  ).toContain("Tutorial 5");
  expect(
    dialog.getByRole("region", { name: "Switcher's Schedule" }).textContent,
  ).toContain("Group 9");
  for (const type of ["Lecture", "Tutorial", "Lab"])
    expect(dialog.getAllByTitle(new RegExp(`CS101 ${type} `))).toHaveLength(2);
  expect(
    dialog.getByRole("img", { name: "Exchange tutorial assignments" })
      .textContent,
  ).toBe("⇄");
  expect(screen.getByRole("dialog").textContent).not.toMatch(
    /student ID|@|PRIVATE/,
  );
  await user.click(dialog.getByRole("button", { name: "Cancel" }));
  expect(completed).toBe(false);
  expect(
    fetchMock.mock.calls.filter(([, options]) => options?.method === "POST"),
  ).toHaveLength(0);
});

it("confirms once using the reviewed version and immediately shows the new tutorial's matches", async () => {
  const user = userEvent.setup();
  const changed = vi.fn();
  render(<SwapRequestsPanel onChanged={changed} />);
  await user.click(
    await screen.findByRole("button", { name: "Compare & Custom" }),
  );
  const button = within(screen.getByRole("dialog")).getByRole("button", {
    name: "Confirm Swap",
  });
  await waitFor(() => expect(button.hasAttribute("disabled")).toBe(false));
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  const posts = fetchMock.mock.calls.filter(
    ([, options]) => options?.method === "POST",
  );
  expect(posts).toHaveLength(1);
  expect(String(posts[0][0])).toContain("/peer-request/complete");
  expect(JSON.parse(String(posts[0][1]?.body))).toEqual({
    comparisonVersion: version,
  });
  await screen.findByRole("row", { name: /Request 1 9 7/ });
  expect(screen.queryByRole("row", { name: /Request 1 9 5/ })).toBeNull();
  expect(changed).toHaveBeenCalledTimes(1);
});

it("Ignore persists through the API and removes only that card", async () => {
  const user = userEvent.setup();
  render(<SwapRequestsPanel />);
  await user.click(
    await screen.findByRole("button", { name: "Compare & Custom" }),
  );
  await user.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Ignore" }),
  );
  await screen.findByText("No matching tutorial swaps right now");
  const post = fetchMock.mock.calls.find(
    ([, options]) => options?.method === "POST",
  );
  expect(String(post?.[0])).toContain("/peer-request/ignore");
  expect(completed).toBe(false);
});

it("creates a request using tutorial numbers rather than group numbers", async () => {
  const user = userEvent.setup();
  render(<SwapRequestsPanel />);
  await user.click(await screen.findByRole("button", { name: "My request" }));
  expect(screen.queryByRole("checkbox", { name: "Tutorial 5" })).toBeNull();
  await user.click(await screen.findByRole("button", { name: "Group 1" }));
  expect(screen.queryByRole("checkbox", { name: "Tutorial 3" })).toBeNull();
  await user.click(await screen.findByRole("checkbox", { name: "Tutorial 5" }));
  await user.click(screen.getByRole("button", { name: "Group 2" }));
  await user.click(screen.getByRole("checkbox", { name: "Tutorial 7" }));
  await user.click(screen.getByRole("button", { name: "Send swap request" }));
  await screen.findByRole("heading", { name: "Your request is open" });
  const post = fetchMock.mock.calls.find(
    ([, options]) => options?.method === "POST",
  );
  expect(JSON.parse(String(post?.[1]?.body))).toEqual({
    desiredTutorialAssignments: [
      { groupNumber: 1, tutorialNumber: 5 },
      { groupNumber: 2, tutorialNumber: 7 },
    ],
  });
});

it("server-pushed changes refresh available swaps without a manual refresh", async () => {
  render(<SwapRequestsPanel />);
  await screen.findByRole("row", { name: /Request 1 9 5/ });
  externallyChanged = true;
  act(() => {
    publishScheduleUpdate();
  });
  await screen.findByRole("row", { name: /Request 1 9 7/ });
  expect(screen.queryByRole("row", { name: /Request 1 9 5/ })).toBeNull();
  expect(screen.getByText("Tutorial 5", { selector: "p" })).toBeTruthy();
});

it("a pushed change disables confirmation of an outdated comparison", async () => {
  const user = userEvent.setup();
  render(<SwapRequestsPanel />);
  await user.click(
    await screen.findByRole("button", { name: "Compare & Custom" }),
  );
  await within(screen.getByRole("dialog")).findByRole("heading", {
    name: "My Schedule",
  });
  act(() => {
    publishScheduleUpdate();
  });
  expect(
    within(screen.getByRole("dialog"))
      .getByRole("button", { name: "Confirm Swap" })
      .hasAttribute("disabled"),
  ).toBe(true);
  expect(completed).toBe(false);
});

it("history distinguishes Completed from Deleted Request and explains invalidation", async () => {
  fetchMock.mockImplementation(async (url) =>
    String(url).endsWith("/context")
      ? reply({
          current: snapshot,
          eligibleTutorials: [5],
          canSubmit: true,
          swapDeadline: "2026-12-31",
        })
      : String(url).endsWith("/open")
        ? reply([])
        : reply([
            { ...peer, status: "COMPLETED" },
            {
              ...peer,
              id: "deleted",
              status: "DELETED",
              invalidationReason: "The coordinator changed this tutorial.",
            },
          ]),
  );
  const user = userEvent.setup();
  render(<SwapRequestsPanel />);
  await user.click(await screen.findByRole("button", { name: /^History/ }));
  expect(screen.getByText("Completed")).toBeTruthy();
  expect(screen.getByText("Deleted Request")).toBeTruthy();
  expect(
    screen.getByText("The coordinator changed this tutorial."),
  ).toBeTruthy();
});

it("available swaps use a numbered table with one comparison button per row", async () => {
  render(<SwapRequestsPanel />);
  const table = await screen.findByRole("table", {
    name: "Available tutorial swap requests",
  });
  const row = within(table).getByRole("row", {
    name: /Request 1 9 5 Compare & Custom/,
  });
  expect(within(row).getAllByRole("button")).toHaveLength(1);
  expect(
    within(table).getByRole("columnheader", { name: "Group number" }),
  ).toBeTruthy();
  expect(
    within(table).getByRole("columnheader", { name: "Tutorial number" }),
  ).toBeTruthy();
});

it("history reuses the My Schedule timetable rather than the old agenda", async () => {
  fetchMock.mockImplementation(async (url) =>
    String(url).endsWith("/context")
      ? reply({
          current: snapshot,
          eligibleTutorials: [5],
          canSubmit: true,
          swapDeadline: "2026-12-31",
        })
      : String(url).endsWith("/open")
        ? reply([])
        : reply([{ ...peer, status: "COMPLETED", counterpart: snapshot }]),
  );
  const user = userEvent.setup();
  render(<SwapRequestsPanel />);
  await user.click(await screen.findByRole("button", { name: /^History/ }));
  await user.click(screen.getByText("View saved schedules"));
  const saved = screen.getByRole("region", { name: "Requested schedule" });
  expect(within(saved).getByTitle(/CS101 Lecture/)).toBeTruthy();
  expect(within(saved).getByTitle(/CS101 Tutorial/)).toBeTruthy();
  expect(within(saved).getByTitle(/CS101 Lab/)).toBeTruthy();
  expect(within(saved).getByText("Mon")).toBeTruthy();
});

it("the same tutorial number is selectable in another group but never in the current group", async () => {
  fetchMock.mockImplementation(async (url, options) => {
    if (options?.method === "POST") return reply({ id: "mine" });
    if (String(url).endsWith("/context"))
      return reply({
        current: snapshot,
        eligibleTutorials: [3, 4],
        eligibleTutorialGroups: [
          { groupNumber: 8, tutorials: [3, 4] },
          { groupNumber: 9, tutorials: [3] },
        ],
        canSubmit: true,
        swapDeadline: "2026-12-31",
      });
    return reply([]);
  });
  const user = userEvent.setup();
  render(<SwapRequestsPanel />);
  await user.click(await screen.findByRole("button", { name: "My request" }));
  await user.click(screen.getByRole("button", { name: "Group 8" }));
  expect(screen.queryByRole("checkbox", { name: "Tutorial 3" })).toBeNull();
  expect(screen.getByRole("checkbox", { name: "Tutorial 4" })).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Group 9" }));
  await user.click(screen.getByRole("checkbox", { name: "Tutorial 3" }));
  await user.click(screen.getByRole("button", { name: "Send swap request" }));
  const post = fetchMock.mock.calls.find(
    ([, options]) => options?.method === "POST",
  );
  expect(JSON.parse(String(post?.[1]?.body))).toEqual({
    desiredTutorialAssignments: [{ groupNumber: 9, tutorialNumber: 3 }],
  });
});

it("selecting and deselecting Tutorial 1 is independent for every group", async () => {
  fetchMock.mockImplementation(async (url, options) => {
    if (options?.method === "POST") return reply({ id: "mine" });
    if (String(url).endsWith("/context"))
      return reply({
        current: snapshot,
        eligibleTutorials: [1],
        eligibleTutorialGroups: [
          { groupNumber: 1, tutorials: [1] },
          { groupNumber: 2, tutorials: [1] },
        ],
        canSubmit: true,
        swapDeadline: "2026-12-31",
      });
    return reply([]);
  });
  const user = userEvent.setup();
  render(<SwapRequestsPanel />);
  await user.click(await screen.findByRole("button", { name: "My request" }));
  await user.click(screen.getByRole("button", { name: "Group 1" }));
  await user.click(screen.getByRole("button", { name: "Group 2" }));
  const [first, second] = screen.getAllByRole("checkbox", {
    name: "Tutorial 1",
  });
  await user.click(first);
  expect((first as HTMLInputElement).checked).toBe(true);
  expect((second as HTMLInputElement).checked).toBe(false);
  await user.click(second);
  await user.click(first);
  expect((first as HTMLInputElement).checked).toBe(false);
  expect((second as HTMLInputElement).checked).toBe(true);
  await user.click(screen.getByRole("button", { name: "Send swap request" }));
  const post = fetchMock.mock.calls.find(
    ([, options]) => options?.method === "POST",
  );
  expect(JSON.parse(String(post?.[1]?.body))).toEqual({
    desiredTutorialAssignments: [{ groupNumber: 2, tutorialNumber: 1 }],
  });
});

it("available requests show only exact current group/tutorial matches even if stale results include others", async () => {
  fetchMock.mockImplementation(async (url) =>
    String(url).endsWith("/context")
      ? reply({
          current: snapshot,
          eligibleTutorials: [5],
          canSubmit: true,
          swapDeadline: "2026-12-31",
        })
      : String(url).endsWith("/open")
        ? reply([
            peer,
            {
              ...peer,
              id: "wrong-group",
              desiredTutorialAssignments: [
                { groupNumber: 9, tutorialNumber: 3 },
              ],
            },
            {
              ...peer,
              id: "wrong-tutorial",
              desiredTutorialAssignments: [
                { groupNumber: 8, tutorialNumber: 4 },
              ],
            },
            { ...peer, id: "ambiguous", desiredTutorialAssignments: undefined },
          ])
        : reply([]),
  );
  render(<SwapRequestsPanel />);
  const table = await screen.findByRole("table", {
    name: "Available tutorial swap requests",
  });
  expect(within(table).getAllByRole("row")).toHaveLength(2);
  expect(
    screen.getByRole("button", { name: "Available Swaps (1)" }),
  ).toBeTruthy();
});
