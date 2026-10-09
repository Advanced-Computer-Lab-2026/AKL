import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";

import { CSV_COLUMNS, MAX_ROWS, downloadTemplate } from "../csvFormat";

/** Which columns the file needs, and an example file to start from. */
export function CsvFormatHelp() {
  return (
    <details className="group rounded-2xl border border-border bg-card p-5 text-card-foreground">
      <summary className="cursor-pointer font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        Which columns does the file need?
      </summary>

      <div className="mt-4 flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          The first row names the columns, in any order. Separate several values
          in one cell with <kbd>;</kbd> or <kbd>|</kbd>, for example{" "}
          <code>CS;DMET</code>. Up to {MAX_ROWS} courses per file. A course code
          that already exists for the same major and semester is updated; any
          other is created.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full min-w-md text-left text-sm">
            <caption className="sr-only">CSV columns</caption>
            <thead className="text-muted-foreground">
              <tr>
                <th scope="col" className="py-2 pr-4 font-semibold">
                  Column
                </th>
                <th scope="col" className="py-2 pr-4 font-semibold">
                  Required
                </th>
                <th scope="col" className="py-2 font-semibold">
                  Value
                </th>
              </tr>
            </thead>
            <tbody>
              {CSV_COLUMNS.map((column) => (
                <tr key={column.name} className="border-t border-border">
                  <td className="py-2 pr-4">
                    <code>{column.name}</code>
                  </td>
                  <td className="py-2 pr-4">
                    {column.isRequired ? "Yes" : "No"}
                  </td>
                  <td className="py-2">{column.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={downloadTemplate}
        >
          <Download />
          Download an example file
        </Button>
      </div>
    </details>
  );
}
