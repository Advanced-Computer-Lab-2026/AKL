import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/Alert";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { createSlotGroup, updateSlotGroup } from "../api";
import type { SlotGroup, SlotGroupInput, SlotType, Day } from "../types";

interface SlotGroupFormProps {
  offeringId: string;
  slot?: SlotGroup;
  onDone: () => void;
  onCancel: () => void;
}

const SLOT_TIMES = [
  { label: "1st Slot (08:30 - 10:00)", start: "08:30", end: "10:00" },
  { label: "2nd Slot (10:00 - 11:30)", start: "10:00", end: "11:30" },
  { label: "3rd Slot (11:30 - 13:00)", start: "11:30", end: "13:00" },
  { label: "4th Slot (13:00 - 14:30)", start: "13:00", end: "14:30" },
  { label: "5th Slot (14:30 - 16:00)", start: "14:30", end: "16:00" },
  { label: "6th Slot (16:00 - 17:30)", start: "16:00", end: "17:30" },
  { label: "7th Slot (17:30 - 19:00)", start: "17:30", end: "19:00" },
  { label: "8th Slot (19:00 - 20:30)", start: "19:00", end: "20:30" }
];

const DAYS: Day[] = ["SATURDAY", "SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"];

export function SlotGroupForm({ offeringId, slot, onDone, onCancel }: SlotGroupFormProps) {
  const { token } = useAuth();
  const isEditing = !!slot;

  const [type, setType] = useState<SlotType>(slot?.type || "LECTURE");
  const [groupNumber, setGroupNumber] = useState(slot?.groupNumber || 1);
  const [day, setDay] = useState<Day>(slot?.day || "SUNDAY");
  const [room, setRoom] = useState(slot?.room || "");
  const [maxCapacity, setMaxCapacity] = useState(slot?.maxCapacity || 30);
  
  // Find which slot index matches the start time
  const initialSlotIndex = slot 
    ? SLOT_TIMES.findIndex(t => t.start === slot.startTime) 
    : 0;
  const [slotIndex, setSlotIndex] = useState(initialSlotIndex >= 0 ? initialSlotIndex : 0);

  const { isSaving, error, submit } = useFormSubmit();


  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    const selectedTime = SLOT_TIMES[slotIndex];

    const input: SlotGroupInput = {
      type,
      groupNumber,
      day,
      room,
      maxCapacity,
      startTime: selectedTime.start,
      endTime: selectedTime.end
    };

    const slotId = slot?.id || (slot as Record<string, string>)?._id;

    void submit(async () => {
      if (isEditing && slotId) {
        await updateSlotGroup(token, offeringId, slotId, input);
      } else {
        await createSlotGroup(token, offeringId, input);
      }
      onDone();
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex gap-4">
        <div className="flex flex-col gap-2 flex-1">
          <label className="font-medium text-sm">Slot Type</label>
          <select 
            className="border p-2 rounded"
            value={type}
            onChange={(e) => setType(e.target.value as SlotType)}
            disabled={isEditing}
          >
            <option value="LECTURE">Lecture</option>
            <option value="TUTORIAL">Tutorial</option>
            <option value="LAB">Lab</option>
          </select>
        </div>

        <div className="flex flex-col gap-2 flex-1">
          <label className="font-medium text-sm">Group Number</label>
          <select 
            className="border p-2 rounded"
            value={groupNumber}
            onChange={(e) => setGroupNumber(Number(e.target.value))}
          >
            {Array.from({ length: 15 }).map((_, i) => (
              <option key={i + 1} value={i + 1}>
                Group {i + 1}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">e.g. Group 1 for 1st {type.toLowerCase()} slot</p>
        </div>
      </div>

      <div className="flex gap-4">
        <div className="flex flex-col gap-2 flex-1">
          <label className="font-medium text-sm">Day</label>
          <select 
            className="border p-2 rounded"
            value={day}
            onChange={(e) => setDay(e.target.value as Day)}
          >
            {DAYS.map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-2 flex-1">
          <label className="font-medium text-sm">Time Slot</label>
          <select 
            className="border p-2 rounded"
            value={slotIndex}
            onChange={(e) => setSlotIndex(Number(e.target.value))}
          >
            {SLOT_TIMES.map((t, i) => (
              <option key={i} value={i}>{t.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex gap-4">
        <div className="flex flex-col gap-2 flex-1">
          <label className="font-medium text-sm">Room</label>
          <input 
            className="border p-2 rounded"
            placeholder="e.g. H20, C3.1"
            value={room} 
            onChange={(e) => setRoom(e.target.value)} 
            required 
          />
        </div>

        <div className="flex flex-col gap-2 flex-1">
          <label className="font-medium text-sm">Maximum Capacity</label>
          <input 
            className="border p-2 rounded"
            type="number"
            value={maxCapacity} 
            onChange={(e) => setMaxCapacity(parseInt(e.target.value, 10))} 
            min={1} 
            required 
          />
        </div>
      </div>

      <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
      <div className="flex gap-3 mt-2">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : isEditing ? "Update Slot" : "Add Slot"}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
