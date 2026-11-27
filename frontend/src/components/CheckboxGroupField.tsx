interface CheckboxOption<V extends string> {
  value: V;
  label: string;
}

interface CheckboxGroupFieldProps<V extends string> {
  /** Used as the id prefix of each checkbox. */
  id: string;
  legend: string;
  options: readonly CheckboxOption<V>[];
  selected: readonly V[];
  onChange: (selected: V[]) => void;
  error?: string;
  /** Marks the group as mandatory with a star after the legend. */
  required?: boolean;
}

/** A labelled group of checkboxes for picking several values. */
export function CheckboxGroupField<V extends string>({
  id,
  legend,
  options,
  selected,
  onChange,
  error,
  required,
}: CheckboxGroupFieldProps<V>) {
  const errorId = `${id}-error`;

  const toggle = (value: V, isChecked: boolean) => {
    onChange(
      isChecked
        ? options
            .map((option) => option.value)
            .filter((v) => v === value || selected.includes(v))
        : selected.filter((v) => v !== value),
    );
  };

  return (
    <fieldset
      aria-describedby={error ? errorId : undefined}
      className="flex flex-col gap-1.5"
    >
      <legend className="mb-1.5 text-sm font-semibold">
        {legend}
        {required && (
          <span aria-hidden="true" className="ml-0.5 text-destructive">
            *
          </span>
        )}
      </legend>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {options.map((option) => (
          <label
            key={option.value}
            htmlFor={`${id}-${option.value}`}
            className="flex items-center gap-2 text-base"
          >
            <input
              id={`${id}-${option.value}`}
              type="checkbox"
              className="size-5 accent-primary"
              checked={selected.includes(option.value)}
              onChange={(event) => toggle(option.value, event.target.checked)}
            />
            {option.label}
          </label>
        ))}
      </div>
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
