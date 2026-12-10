import { Autocomplete } from "@base-ui/react/autocomplete";
import { Search } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { capRoomCode } from "@/lib/campusRooms";

import { CAMPUS } from "../campusData";
import { suggest, suggestionIndex, type Suggestion } from "../suggestions";

const INDEX = suggestionIndex(CAMPUS);

interface RoomSearchFormProps {
  /** The room the map shows now; reset the form with `key` when it changes. */
  initialValue: string;
  onSearch: (room: string) => void;
}

/** A room, building or place box that suggests matches as you type, and its Find button. */
export function RoomSearchForm({
  initialValue,
  onSearch,
}: RoomSearchFormProps) {
  const [value, setValue] = React.useState(capRoomCode(initialValue));
  const suggestions = suggest(CAMPUS, INDEX, value);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch(value);
  }

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className="flex items-end gap-2"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <label htmlFor="campus-room" className="text-sm font-semibold">
          Room or place
        </label>
        <Autocomplete.Root
          items={suggestions}
          mode="none"
          value={value}
          itemToStringValue={(item: Suggestion) => item.query}
          onValueChange={(typed, details) => {
            // Room numbers stop at three digits: a fourth is ignored.
            const next = capRoomCode(typed);
            setValue(next);
            // Picking a suggestion shows it at once; typing waits for Find.
            if (details.reason === "item-press") onSearch(next);
          }}
        >
          <Autocomplete.Input
            id="campus-room"
            placeholder="C7.301, H12, C7 or Gym"
            spellCheck={false}
            className="h-11 w-full rounded-lg border border-input bg-card px-3 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
          />
          <Autocomplete.Portal>
            <Autocomplete.Positioner sideOffset={4} className="isolate z-50">
              <Autocomplete.Popup className="max-h-80 w-(--anchor-width) overflow-y-auto rounded-container border border-border bg-popover p-1 text-popover-foreground shadow-md empty:hidden">
                <Autocomplete.List>
                  {(item: Suggestion) => (
                    <Autocomplete.Item
                      key={item.id}
                      value={item}
                      className="flex cursor-pointer flex-wrap items-baseline justify-between gap-x-3 rounded-control px-2 py-1.5 outline-none data-highlighted:bg-muted"
                    >
                      <span className="font-semibold whitespace-nowrap tabular-nums">
                        {item.label}
                      </span>
                      <span className="text-xs whitespace-nowrap text-muted-foreground">
                        {item.detail}
                      </span>
                    </Autocomplete.Item>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      </div>
      <Button type="submit" size="lg" className="h-11 px-4">
        <Search aria-hidden="true" />
        Find
      </Button>
    </form>
  );
}
