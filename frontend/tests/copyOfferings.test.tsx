import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { CopyOfferingsForm } from "@/features/course-offerings/components/CopyOfferingsForm";
import type { AcademicTerm } from "@/features/academic-terms/types";

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ token: "admin-token" }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
const fetchMock = vi.fn<typeof fetch>();
const source: AcademicTerm = {
  id: "source",
  academicYear: "2026-2027",
  season: "WINTER",
  termStart: "2026-09-01",
  termEnd: "2027-01-31",
  teachingStart: "2026-09-20",
  teachingEnd: "2027-01-10",
  advisingDeadline: "2026-12-31",
  swapDeadline: "2026-12-31",
  status: "CURRENT",
};
const target: AcademicTerm = {
  ...source,
  id: "target",
  season: "SPRING",
  termStart: "2027-02-01",
  status: "UPCOMING",
};
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

it("copies the selected source into the selected target and displays copied/skipped counts", async () => {
  fetchMock.mockResolvedValue(
    new Response(
      JSON.stringify({
        success: true,
        data: {
          copied: [{ offering: "new" }],
          skipped: [{ offering: "existing" }],
          conflicts: [],
        },
      }),
      { status: 201 },
    ),
  );
  const onCopied = vi.fn();
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <CopyOfferingsForm
        terms={[source, target]}
        targetTermId="target"
        onCopied={onCopied}
      />
    </MemoryRouter>,
  );
  await user.click(screen.getAllByRole("combobox")[0]);
  await user.click(await screen.findByRole("option", { name: "2026-2027" }));
  await user.click(
    screen.getByRole("button", { name: "Copy as unpublished drafts" }),
  );
  expect(await screen.findByRole("status")).toHaveProperty(
    "textContent",
    "1 copied as unpublished drafts; 1 skipped because they already exist.",
  );
  expect(onCopied).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0][0]).toBe("/api/course-offerings/duplicate");
  expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
    sourceAcademicYear: "2026-2027",
    sourceSeason: "WINTER",
    targetTermId: "target",
  });
});

it("displays an actionable database configuration error without claiming the copy succeeded", async () => {
  const message =
    "This action requires MongoDB transactions. Configure your local MongoDB as a replica set, or use MongoDB Atlas, then retry.";
  fetchMock.mockResolvedValue(
    new Response(
      JSON.stringify({
        success: false,
        error: { message, code: "TRANSACTIONS_UNAVAILABLE" },
      }),
      { status: 503 },
    ),
  );
  const onCopied = vi.fn();
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <CopyOfferingsForm
        terms={[source, target]}
        targetTermId="target"
        onCopied={onCopied}
      />
    </MemoryRouter>,
  );
  await user.click(screen.getAllByRole("combobox")[0]);
  await user.click(await screen.findByRole("option", { name: "2026-2027" }));
  await user.click(
    screen.getByRole("button", { name: "Copy as unpublished drafts" }),
  );
  await waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith(message, expect.any(Object)),
  );
  expect(onCopied).not.toHaveBeenCalled();
  expect(screen.queryByRole("status")).toBeNull();
});
