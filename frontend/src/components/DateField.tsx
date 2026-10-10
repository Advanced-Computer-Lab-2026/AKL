import { DatePicker } from "@/components/ui/date-picker";

interface DateFieldProps {
  id: string;
  label: string;
  /** "YYYY-MM-DD", or "" when no date is chosen. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  placeholder?: string;
  disabled?: boolean;
}

/** A labelled date picker that looks and reports errors like `TextField`. */
export function DateField({
  id,
  label,
  value,
  onChange,
  error,
  placeholder,
  disabled,
}: DateFieldProps) {
  const errorId = `${id}-error`;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <DatePicker
        id={id}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className="h-11 rounded-lg bg-card px-3 text-base"
      />
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
