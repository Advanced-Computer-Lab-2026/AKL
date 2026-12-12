import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { RoomTypePicker } from "@/features/room-reservations/components/RoomTypePicker";

describe("RoomTypePicker", () => {
  it("shows an expandable room-type dropdown with lecture room selected", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();

    render(<RoomTypePicker value="LECTURE_ROOM" onChange={onChange} />);

    const picker = screen.getByRole("combobox", { name: "Room type" });
    expect(picker.textContent).toContain("Lecture room");

    await user.click(picker);
    await user.click(screen.getByRole("option", { name: /Computer lab/ }));

    expect(onChange).toHaveBeenCalledWith("COMPUTER_LAB");
  });
});
