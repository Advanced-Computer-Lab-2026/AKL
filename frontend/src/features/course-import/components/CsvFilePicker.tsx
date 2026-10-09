import { FileUp } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";

interface CsvFilePickerProps {
  label: string;
  variant?: "default" | "outline";
  onChoose: (file: File) => void;
}

/** A button that opens the file chooser for one .csv file. */
export function CsvFilePicker({
  label,
  variant = "default",
  onChoose,
}: CsvFilePickerProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Clear it so choosing the same (fixed) file again still fires.
          event.target.value = "";
          if (file) onChoose(file);
        }}
      />
      <Button
        type="button"
        size="lg"
        variant={variant}
        className="h-11 self-start"
        onClick={() => inputRef.current?.click()}
      >
        <FileUp />
        {label}
      </Button>
    </>
  );
}
