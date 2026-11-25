import React, { useState, useMemo, useEffect } from "react";
import { toast } from "sonner";

import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { createSlotGroup, updateSlotGroup } from "../api";
import { DAY_LABEL, SLOT_TYPE_LABEL } from "../labels";
import type { SlotGroup, SlotGroupInput, SlotType, Day } from "../types";
import { formatClockRange } from "@/lib/dateTime";

interface SlotGroupFormProps {
  offeringId?: string;
  slot?: SlotGroup;
  onDone: (savedInput?: SlotGroupInput) => void;
  onCancel: () => void;
  formId?: string;
  hideActions?: boolean;
  onSavingChange?: (saving: boolean) => void;
}

const DEFAULT_SLOT_TIMES = [
  { label: `1st Slot (${formatClockRange("08:15", "09:45")})`, start: "08:15", end: "09:45" },
  { label: `2nd Slot (${formatClockRange("10:00", "11:30")})`, start: "10:00", end: "11:30" },
  { label: `3rd Slot (${formatClockRange("11:45", "13:15")})`, start: "11:45", end: "13:15" },
  { label: `4th Slot (${formatClockRange("13:30", "15:00")})`, start: "13:30", end: "15:00" },
  { label: `4th Slot Alt (${formatClockRange("13:45", "15:15")})`, start: "13:45", end: "15:15" },
  { label: `5th Slot (${formatClockRange("15:15", "16:45")})`, start: "15:15", end: "16:45" },
  { label: `5th Slot Alt (${formatClockRange("15:45", "17:15")})`, start: "15:45", end: "17:15" },
  { label: `6th Slot (${formatClockRange("17:30", "19:00")})`, start: "17:30", end: "19:00" },
  { label: `7th Slot (${formatClockRange("19:15", "20:45")})`, start: "19:15", end: "20:45" },
  { label: `8th Slot (${formatClockRange("21:00", "22:30")})`, start: "21:00", end: "22:30" },
];

const DAYS: Day[] = [
  "SATURDAY",
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
];

export function SlotGroupForm({
  offeringId,
  slot,
  onDone,
  onCancel,
  formId = "slot-group-form",
  hideActions = false,
  onSavingChange,
}: SlotGroupFormProps) {
  const { token } = useAuth();
  const isEditing = !!slot;

  const [type, setType] = useState<SlotType>(slot?.type || "LECTURE");
  const [day, setDay] = useState<Day>(slot?.day || "SUNDAY");
  const [room, setRoom] = useState(slot?.room || "");
  const [maxCapacity, setMaxCapacity] = useState(slot?.maxCapacity || 30);

  // Compute all available slot times, guaranteeing that an existing slot's custom time is preserved
  const slotTimes = useMemo(() => {
    if (
      slot?.startTime &&
      slot?.endTime &&
      !DEFAULT_SLOT_TIMES.some((t) => t.start === slot.startTime)
    ) {
      return [
        {
          label: `Current (${formatClockRange(slot.startTime, slot.endTime)})`,
          start: slot.startTime,
          end: slot.endTime,
        },
        ...DEFAULT_SLOT_TIMES,
      ];
    }
    return DEFAULT_SLOT_TIMES;
  }, [slot]);

  // Find which slot index matches the start time
  const initialSlotIndex = slot
    ? slotTimes.findIndex((t) => t.start === slot.startTime)
    : 0;
  const [slotIndex, setSlotIndex] = useState(
    initialSlotIndex >= 0 ? initialSlotIndex : 0
  );

  const { isSaving, error, submit, reset } = useFormSubmit();

  useEffect(() => {
    onSavingChange?.(isSaving);
  }, [isSaving, onSavingChange]);

  const handleFieldChange = <T,>(
    setter: React.Dispatch<React.SetStateAction<T>>,
    val: T
  ) => {
    reset();
    setter(val);
  };

  const minCapacity = slot?.assignedCount && slot.assignedCount > 0 ? slot.assignedCount : 1;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (maxCapacity < minCapacity) {
      toast.error(
        `Cannot reduce max capacity below ${slot?.assignedCount} assigned students (Req 25).`
      );
      return;
    }

    const selectedTime = slotTimes[slotIndex] || DEFAULT_SLOT_TIMES[0];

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
      try {
        if (offeringId) {
          if (isEditing && slotId) {
            await updateSlotGroup(token, offeringId, slotId, input);
            toast.success("Slot updated.");
          } else {
            await createSlotGroup(token, offeringId, input);
            toast.success("Slot added.");
          }
        }
        onDone(input);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to save slot.";
        toast.error(msg);
      }
    });
  };

  return (
    <form
      id={formId}
      onSubmit={handleSubmit}
      className="flex flex-col gap-4"
    >
      <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="font-medium text-sm">Slot Type</label>
          <Select
            className="border border-border p-2 rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            value={type}
            onChange={(e) => handleFieldChange(setType, e.target.value as SlotType)}
          >
            <option value="LECTURE">{SLOT_TYPE_LABEL.LECTURE}</option>
            <option value="TUTORIAL">{SLOT_TYPE_LABEL.TUTORIAL}</option>
            <option value="LAB">{SLOT_TYPE_LABEL.LAB}</option>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="font-medium text-sm">Day</label>
          <Select
            className="border border-border p-2 rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            value={day}
            onChange={(e) => handleFieldChange(setDay, e.target.value as Day)}
          >
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {DAY_LABEL[d]}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="font-medium text-sm">Time Slot</label>
          <Select
            className="border border-border p-2 rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            value={slotIndex}
            onChange={(e) => handleFieldChange(setSlotIndex, Number(e.target.value))}
          >
            {slotTimes.map((t, i) => (
              <option key={i} value={i}>
                {t.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="font-medium text-sm">Room</label>
          <input
            className={`border border-border p-2 rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring ${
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
          <label className="font-medium text-sm">
            Max Capacity{" "}
            {slot?.assignedCount && slot.assignedCount > 0 ? (
              <span className="text-xs font-normal text-muted-foreground">
                ({slot.assignedCount} assigned)
              </span>
            ) : null}
          </label>
          <input
            className="border border-border p-2 rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            type="number"
            value={maxCapacity}
            onChange={(e) =>
              handleFieldChange(setMaxCapacity, parseInt(e.target.value, 10) || 0)
            }
            min={minCapacity}
            required
            title={
              slot?.assignedCount
                ? `Cannot be lower than ${slot.assignedCount} (assigned students)`
                : "Enter slot maximum capacity"
            }
          />
        </div>
      </div>

      {!hideActions && (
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
      )}
    </form>
  );
}
