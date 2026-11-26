import * as React from "react";
import { format, parseISO } from "date-fns";
import { enGB } from "date-fns/locale";
import type { DateRange } from "react-day-picker";
import { CalendarIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface DateRangeFieldProps {
  id: string;
  label: string;
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
}

export function DateRangeField({
  id,
  label,
  from,
  to,
  onChange,
}: DateRangeFieldProps) {
  const [open, setOpen] = React.useState(false);
  const [dragRange, setDragRange] = React.useState<DateRange | null>(null);
  const dragStart = React.useRef<Date | null>(null);
  const dragEnd = React.useRef<Date | null>(null);
  const didDrag = React.useRef(false);
  const ignoreNextSelect = React.useRef(false);
  const selected: DateRange = dragRange ?? {
    from: from ? parseISO(from) : undefined,
    to: to ? parseISO(to) : undefined,
  };
  const labelText =
    selected.from && selected.to
      ? `${format(selected.from, "d MMM yyyy", { locale: enGB })} - ${format(selected.to, "d MMM yyyy", { locale: enGB })}`
      : selected.from
        ? `From ${format(selected.from, "d MMM yyyy", { locale: enGB })}`
        : selected.to
          ? `Until ${format(selected.to, "d MMM yyyy", { locale: enGB })}`
          : "Any date";

  React.useEffect(() => {
    if (!open) return undefined;

    const finishDrag = () => {
      if (dragStart.current && didDrag.current && dragEnd.current) {
        const start = dragStart.current;
        const end = dragEnd.current;
        onChange({
          from: format(start < end ? start : end, "yyyy-MM-dd"),
          to: format(start < end ? end : start, "yyyy-MM-dd"),
        });
        ignoreNextSelect.current = true;
        setDragRange(null);
        window.setTimeout(() => {
          setOpen(false);
          ignoreNextSelect.current = false;
        }, 0);
      }
      dragStart.current = null;
      dragEnd.current = null;
      didDrag.current = false;
    };

    window.addEventListener("mouseup", finishDrag);
    return () => window.removeEventListener("mouseup", finishDrag);
  }, [open, onChange]);

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <Popover
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (nextOpen) ignoreNextSelect.current = false;
        }}
      >
        <PopoverTrigger
          render={
            <Button
              id={id}
              type="button"
              variant="outline"
              className="h-11 w-full justify-start rounded-lg bg-card px-3 text-left font-normal"
            />
          }
        >
          <CalendarIcon aria-hidden="true" />
          <span className="truncate">{labelText}</span>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <div
            onMouseDownCapture={(event) => {
              if (!(event.target instanceof Element)) return;
              const isoDate = event.target
                .closest<HTMLButtonElement>("[data-day-iso]")
                ?.getAttribute("data-day-iso");
              if (!isoDate) return;
              const date = parseISO(isoDate);
              dragStart.current = date;
              dragEnd.current = date;
              didDrag.current = false;
            }}
          >
            <Calendar
              mode="range"
              min={1}
              locale={enGB}
              captionLayout="dropdown"
              startMonth={new Date(2000, 0)}
              endMonth={new Date(2100, 11)}
              selected={selected}
              defaultMonth={selected.from}
              onDayMouseEnter={(date, _modifiers, event) => {
                if (!dragStart.current || event.buttons !== 1) return;
                dragEnd.current = date;
                didDrag.current ||=
                  date.getTime() !== dragStart.current.getTime();
                if (didDrag.current) {
                  setDragRange({
                    from: dragStart.current < date ? dragStart.current : date,
                    to: dragStart.current < date ? date : dragStart.current,
                  });
                }
              }}
              onSelect={(range) => {
                if (ignoreNextSelect.current) {
                  ignoreNextSelect.current = false;
                  return;
                }
                setDragRange(null);
                onChange({
                  from: range?.from ? format(range.from, "yyyy-MM-dd") : "",
                  to: range?.to ? format(range.to, "yyyy-MM-dd") : "",
                });
                if (range?.from && range.to) setOpen(false);
              }}
            />
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
