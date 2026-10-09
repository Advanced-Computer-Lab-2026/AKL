import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { FloatingAlert } from "@/components/FloatingAlert";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { createSlotGroup, updateSlotGroup } from "../api";
import type { SlotGroup, SlotGroupInput, SlotType, Day } from "../types";

interface SlotGroupFormProps {
  offeringId?: string;
  slot?: SlotGroup;
  onDone: (savedInput?: SlotGroupInput) => void;
  onCancel: () => void;
}

const SLOT_TIMES = [
  { label: "1st Slot (08:15 - 09:45)", start: "08:15", end: "09:45" },
  { label: "2nd Slot (10:00 - 11:30)", start: "10:00", end: "11:30" },
  { label: "3rd Slot (11:45 - 13:15)", start: "11:45", end: "13:15" },
  { label: "4th Slot (13:45 - 15:15)", start: "13:45", end: "15:15" },
  { label: "5th Slot (15:45 - 17:15)", start: "15:45", end: "17:15" },
  { label: "6th Slot (17:30 - 19:00)", start: "17:30", end: "19:00" },
  { label: "7th Slot (19:15 - 20:45)", start: "19:15", end: "20:45" },
  { label: "8th Slot (21:00 - 22:30)", start: "21:00", end: "22:30" },
];

const DAYS: Day[] = [
  "SATURDAY",
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
];

export function SlotGroupForm({
  offeringId,
  slot,
  onDone,
  onCancel,
}: SlotGroupFormProps) {
  const { token } = useAuth();
  const isEditing = !!slot;

  const [type, setType] = useState<SlotType>(slot?.type || "LECTURE");
  const [day, setDay] = useState<Day>(slot?.day || "SUNDAY");
  const [room, setRoom] = useState(slot?.room || "");
  const [maxCapacity, setMaxCapacity] = useState(slot?.maxCapacity || 30);

  // Find which slot index matches the start time
  const initialSlotIndex = slot
    ? SLOT_TIMES.findIndex((t) => t.start === slot.startTime)
    : 0;
  const [slotIndex, setSlotIndex] = useState(
    initialSlotIndex >= 0 ? initialSlotIndex : 0
  );

  const { isSaving, error, submit, reset } = useFormSubmit();

  const handleFieldChange = <T,>(setter: React.Dispatch<React.SetStateAction<T>>, val: T) => {
    reset();
    setter(val);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    const selectedTime = SLOT_TIMES[slotIndex];

    const input: SlotGroupInput = {
      type,
      ...(slot?.groupNumber ? { groupNumber: slot.groupNumber } : {}),
      day,
      room: room.trim().toUpperCase(),
      maxCapacity,
      startTime: selectedTime.start,
      endTime: selectedTime.end,
    };

    const slotId = slot?.id || (slot as unknown as Record<string, string>)?._id;

    void submit(async () => {
      if (offeringId) {
        if (isEditing && slotId) {
          await updateSlotGroup(token, offeringId, slotId, input);
        } else {
          await createSlotGroup(token, offeringId, input);
        }
      }
      onDone(input);
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <FloatingAlert message={error} onDismiss={reset} autoDismissMs={6000} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="font-medium text-sm">Slot Type</label>
          <select
            className="border p-2 rounded text-sm bg-background"
            value={type}
            onChange={(e) => handleFieldChange(setType, e.target.value as SlotType)}
            disabled={isEditing}
          >
            <option value="LECTURE">Lecture</option>
            <option value="TUTORIAL">Tutorial</option>
            <option value="LAB">Lab</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="font-medium text-sm">Day</label>
          <select
            className="border p-2 rounded text-sm bg-background"
            value={day}
            onChange={(e) => handleFieldChange(setDay, e.target.value as Day)}
          >
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="font-medium text-sm">Time Slot</label>
          <select
            className="border p-2 rounded text-sm bg-background"
            value={slotIndex}
            onChange={(e) => handleFieldChange(setSlotIndex, Number(e.target.value))}
          >
            {SLOT_TIMES.map((t, i) => (
              <option key={i} value={i}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="font-medium text-sm">Room</label>
          <input
            className={`border p-2 rounded text-sm bg-background ${
              error && error.toLowerCase().includes("conflict")
                ? "border-destructive ring-1 ring-destructive/40"
                : ""
            }`}
            placeholder="e.g. H20, C3.1"
            value={room}
            onChange={(e) => handleFieldChange(setRoom, e.target.value)}
            required
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="font-medium text-sm">Max Capacity</label>
          <input
            className="border p-2 rounded text-sm bg-background"
            type="number"
            value={maxCapacity}
            onChange={(e) =>
              handleFieldChange(setMaxCapacity, parseInt(e.target.value, 10))
            }
            min={1}
            required
          />
        </div>
      </div>

      <div className="flex gap-3 mt-2">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : isEditing ? "Update Slot" : "Add Slot"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            reset();
            onCancel();
          }}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
