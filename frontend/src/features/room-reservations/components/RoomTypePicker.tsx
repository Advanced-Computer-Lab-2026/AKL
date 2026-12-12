import { SelectField } from "@/components/SelectField";

import type { RoomType } from "../api";
import { ROOM_TYPES } from "../labels";

interface RoomTypePickerProps {
  value: RoomType;
  onChange: (value: RoomType) => void;
}

/** A clearly expandable room-type choice, defaulting to a lecture room. */
export function RoomTypePicker({ value, onChange }: RoomTypePickerProps) {
  return (
    <SelectField
      id="reserve-room-type"
      label="Room type"
      value={value}
      onChange={(event) => onChange(event.target.value as RoomType)}
      className="max-w-md"
    >
      {ROOM_TYPES.map(({ value: type, label, hint }) => (
        <option key={type} value={type}>
          {label} - {hint}
        </option>
      ))}
    </SelectField>
  );
}
