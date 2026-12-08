import { Search } from "lucide-react";
import * as React from "react";

import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";

const EXAMPLES = ["C7.301", "H12", "D4.105", "B1.02"];

interface RoomSearchFormProps {
  /** The room the map shows now; reset the form with `key` when it changes. */
  initialValue: string;
  onSearch: (room: string) => void;
}

/** A room code box, with a few example codes to try. */
export function RoomSearchForm({
  initialValue,
  onSearch,
}: RoomSearchFormProps) {
  const [value, setValue] = React.useState(initialValue);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch(value);
  }

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 text-card-foreground"
    >
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <TextField
            id="campus-room"
            label="Room"
            placeholder="C7.301 or H12"
            autoComplete="off"
            spellCheck={false}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </div>
        <Button type="submit" size="lg" className="h-11 px-4">
          <Search aria-hidden="true" />
          Find
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <span>Try</span>
        {EXAMPLES.map((example) => (
          <Button
            key={example}
            type="button"
            variant="secondary"
            size="sm"
            className="rounded-full tabular-nums"
            onClick={() => {
              setValue(example);
              onSearch(example);
            }}
          >
            {example}
          </Button>
        ))}
      </div>
    </form>
  );
}
