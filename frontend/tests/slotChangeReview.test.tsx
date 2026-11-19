import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { SlotChangeDecisionForm } from "@/features/schedule/components/SlotChangeDecisionForm";
import { SlotChangeRequestsPanel } from "@/features/schedule/components/SlotChangeRequestsPanel";
import type {
  OfferingOption,
  ScheduleView,
  SlotOption,
} from "@/features/schedule/types";
import { fetchMock, reply, record, listing } from "./requestFixtures";

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ token: "advisor-token" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const slot: SlotOption = {
  id: "replacement",
  type: "LECTURE",
  groupNumber: 2,
  day: "TUESDAY",
  startTime: "09:00",
  endTime: "10:00",
  room: "C2",
  maxCapacity: 30,
  remaining: 12,
};
const options: OfferingOption[] = [
  {
    offering: "offering",
    courseCode: "CS101",
    courseName: "Computer Science",
    majors: ["CS"],
    recommendedSemester: 3,
    isInSeason: true,
    lectureHours: 2,
    tutorialHours: 0,
    labHours: 0,
    slots: [
      slot,
      { ...slot, id: "full", groupNumber: 3, remaining: 0 },
      { ...slot, id: "clash", groupNumber: 4, day: "WEDNESDAY" },
      { ...slot, id: "assigned", type: "TUTORIAL", day: "WEDNESDAY" },
    ],
  },
];
const schedule: ScheduleView = {
  id: "schedule",
  student: { id: "student", fullName: "Student" },
  scheduleType: "ADVISING",
  workflowStatus: "CHANGE_REQUEST_PENDING",
  entries: [
    {
      offering: "offering",
      course: "course",
      lectureSlot: "original-slot",
      tutorialSlot: "assigned",
    },
  ],
  groupNumber: null,
  tutorial: null,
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
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

it("requires an explicit decision and lets an advisor reject with an explanation without choosing a replacement", async () => {
  const decide = vi.fn();
  const user = userEvent.setup();
  render(
    <SlotChangeDecisionForm
      request={record("PENDING")}
      options={options}
      schedule={schedule}
      busy={false}
      decide={decide}
    />,
  );
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(screen.queryByRole("button", { name: "Reject request" })).toBeNull();
  await user.click(
    screen.getByRole("button", { name: "Keep the current slot" }),
  );
  await user.type(
    screen.getByLabelText("Message to the student (optional)"),
    "No suitable alternative",
  );
  await user.click(screen.getByRole("button", { name: "Reject request" }));
  expect(decide).toHaveBeenCalledWith({
    status: "REJECTED",
    response: "No suitable alternative",
  });
});

it("previews the selected replacement and disables full or overlapping choices before approval", async () => {
  const decide = vi.fn();
  const user = userEvent.setup();
  render(
    <SlotChangeDecisionForm
      request={record("PENDING")}
      options={options}
      schedule={schedule}
      busy={false}
      decide={decide}
    />,
  );
  await user.click(
    screen.getByRole("button", { name: "Approve a different slot" }),
  );
  expect(
    screen
      .getByRole("button", { name: "Approve slot change" })
      .hasAttribute("disabled"),
  ).toBe(true);
  await user.click(screen.getByRole("combobox"));
  expect(
    (await screen.findByRole("option", { name: /Group 3.*Full/ })).getAttribute(
      "aria-disabled",
    ),
  ).toBe("true");
  expect(
    (
      await screen.findByRole("option", { name: /Group 4.*Overlaps/ })
    ).getAttribute("aria-disabled"),
  ).toBe("true");
  await user.click(
    await screen.findByRole("option", { name: /Group 2.*12 seats free/ }),
  );
  expect(screen.getByText("New lecture: group 2")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Approve slot change" }));
  expect(decide).toHaveBeenCalledWith({
    status: "APPROVED",
    replacementSlotId: "replacement",
    response: "",
  });
});

it("puts pending requests first and keeps previous decisions collapsed, then saves through the existing staff API", async () => {
  let decided = false;
  fetchMock.mockImplementation(async (url, init) => {
    if (init?.method === "POST") {
      decided = true;
      return reply({ status: "REJECTED" });
    }
    if (String(url).endsWith("/schedules/options")) return reply(options);
    return reply(
      listing(
        decided
          ? [record("REJECTED"), record("APPROVED")]
          : [record("APPROVED"), record("PENDING")],
      ),
    );
  });
  const user = userEvent.setup();
  const changed = vi.fn();
  render(
    <SlotChangeRequestsPanel
      studentId="student"
      schedule={schedule}
      onChanged={changed}
    />,
  );
  await screen.findByText(/1 request needs your decision/);
  expect(
    screen.getByText("Previous decisions (1)").closest("details")?.open,
  ).toBe(false);
  expect(screen.getAllByRole("article")[0].textContent).toContain("Pending");
  await user.click(
    screen.getByRole("button", { name: "Keep the current slot" }),
  );
  await user.click(screen.getByRole("button", { name: "Reject request" }));
  await screen.findByText(/No requests need your decision/);
  const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST");
  expect(String(post?.[0])).toContain(
    "/schedule-change-requests/pending/decision",
  );
  expect(JSON.parse(String(post?.[1]?.body))).toEqual({
    status: "REJECTED",
    response: "",
  });
  expect(changed).toHaveBeenCalledTimes(1);
});
