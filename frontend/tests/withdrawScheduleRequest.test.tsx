import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { WithdrawScheduleRequestButton } from "@/features/schedule/components/WithdrawScheduleRequestButton";
import { fetchMock, reply } from "./requestFixtures";

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ token: "student-token" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

describe("REQ 39 / 42 withdrawal confirmation", () => {
  it.each(["swap", "slot-change"] as const)(
    "requires confirmation and allows cancellation for %s requests",
    async (kind) => {
      const changed = vi.fn();
      const user = userEvent.setup();
      render(
        <WithdrawScheduleRequestButton
          kind={kind}
          requestId="request-1"
          onWithdrawn={changed}
        />,
      );
      await user.click(
        screen.getByRole("button", {
          name: kind === "swap" ? "Delete request" : "Withdraw request",
        }),
      );
      expect(screen.getByRole("dialog")).toBeTruthy();
      expect(fetchMock).not.toHaveBeenCalled();
      await user.click(screen.getByRole("button", { name: "Keep request" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(fetchMock).not.toHaveBeenCalled();
      expect(changed).not.toHaveBeenCalled();
    },
  );

  it.each(["swap", "slot-change"] as const)(
    "posts to the existing %s endpoint only after confirmation and refreshes",
    async (kind) => {
      const changed = vi.fn();
      fetchMock.mockResolvedValue(reply({ status: "WITHDRAWN" }));
      const user = userEvent.setup();
      render(
        <WithdrawScheduleRequestButton
          kind={kind}
          requestId="request-1"
          onWithdrawn={changed}
        />,
      );
      await user.click(
        screen.getByRole("button", {
          name: kind === "swap" ? "Delete request" : "Withdraw request",
        }),
      );
      await user.click(
        within(screen.getByRole("dialog")).getByRole("button", {
          name: kind === "swap" ? "Delete request" : "Withdraw request",
        }),
      );
      await waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, options] = fetchMock.mock.calls[0];
      expect(url).toBe(
        `/api/schedules/me/${kind === "swap" ? "swap-requests" : "change-requests"}/request-1/withdraw`,
      );
      expect(options).toMatchObject({
        method: "POST",
        headers: { Authorization: "Bearer student-token" },
      });
      expect(toast.success).toHaveBeenCalledTimes(1);
    },
  );

  it("prevents duplicate submissions and keeps the modal locked while saving", async () => {
    const pending = Promise.withResolvers<Response>();
    fetchMock.mockReturnValue(pending.promise);
    const changed = vi.fn();
    const user = userEvent.setup();
    render(
      <WithdrawScheduleRequestButton
        kind="slot-change"
        requestId="request-1"
        onWithdrawn={changed}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Withdraw request" }));
    const confirm = within(screen.getByRole("dialog")).getByRole("button", {
      name: "Withdraw request",
    });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(confirm.hasAttribute("disabled")).toBe(true);
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeTruthy();
    await act(async () => {
      pending.resolve(reply({ status: "WITHDRAWN" }));
    });
    await waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
  });

  it("shows a failure toast without falsely reporting success", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    const changed = vi.fn();
    const user = userEvent.setup();
    render(
      <WithdrawScheduleRequestButton
        kind="swap"
        requestId="request-1"
        onWithdrawn={changed}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Delete request" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Delete request",
      }),
    );
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
    expect(changed).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("refreshes a stale request when the server rejects an invalid transition", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            message: "Only pending requests can be withdrawn.",
            code: "REQUEST_NOT_PENDING",
          },
        }),
        { status: 409 },
      ),
    );
    const changed = vi.fn();
    const user = userEvent.setup();
    render(
      <WithdrawScheduleRequestButton
        kind="slot-change"
        requestId="request-1"
        onWithdrawn={changed}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Withdraw request" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Withdraw request",
      }),
    );
    await waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
    expect(toast.error).toHaveBeenCalledWith(
      "Only pending requests can be withdrawn.",
    );
    expect(toast.success).not.toHaveBeenCalled();
  });
});
