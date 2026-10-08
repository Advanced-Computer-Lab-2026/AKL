import { CircleCheck, Upload } from "lucide-react";

import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";

import { useCourseImport } from "../hooks/useCourseImport";
import { CsvFilePicker } from "./CsvFilePicker";
import { CsvFormatHelp } from "./CsvFormatHelp";
import { ImportErrorList } from "./ImportErrorList";
import { ImportPlanTable } from "./ImportPlanTable";

/**
 * #128: choose a CSV, see every problem in it (nothing is imported until the
 * whole file is valid), then import it and see what was created and updated.
 */
export function CourseImportView() {
  const { state, chooseFile, confirmImport, reset } = useCourseImport();

  return (
    <div className="flex max-w-5xl flex-col gap-5">
      <CsvFormatHelp />

      {state.step === "choose" && (
        <CsvFilePicker label="Choose a CSV file" onChoose={chooseFile} />
      )}

      {state.step === "checking" && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Spinner />
          Checking {state.fileName}…
        </p>
      )}

      {state.step === "invalid" && (
        <>
          <div role="alert">
            <Alert>
              <span className="font-semibold">{state.fileName}:</span>{" "}
              {state.message}
            </Alert>
          </div>
          {state.errors && <ImportErrorList errors={state.errors} />}
          <CsvFilePicker
            label="Choose the corrected file"
            onChoose={chooseFile}
          />
        </>
      )}

      {state.step === "ready" && (
        <>
          <p className="flex items-start gap-2">
            <CircleCheck
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-primary"
            />
            <span>
              <span className="font-semibold">{state.fileName}</span> has no
              problems. Nothing has been saved yet; review the courses below,
              then import them.
            </span>
          </p>
          <ImportPlanTable plan={state.plan} title="Courses in this file" />
          <div aria-live="assertive">
            {state.error && <Alert>{state.error}</Alert>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="lg"
              className="h-11"
              disabled={state.isImporting}
              aria-busy={state.isImporting}
              onClick={confirmImport}
            >
              {state.isImporting ? <Spinner /> : <Upload />}
              {state.isImporting
                ? "Importing…"
                : `Import ${state.plan.totalRows} ${state.plan.totalRows === 1 ? "course" : "courses"}`}
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="h-11"
              disabled={state.isImporting}
              onClick={reset}
            >
              Choose a different file
            </Button>
          </div>
        </>
      )}

      {state.step === "done" && (
        <>
          <p
            role="status"
            className="flex items-center gap-2 rounded-lg bg-secondary px-3 py-2.5 text-secondary-foreground"
          >
            <CircleCheck aria-hidden="true" className="size-5" />
            Imported {state.fileName}: {state.result.created} created,{" "}
            {state.result.updated} updated.
          </p>
          <ImportPlanTable plan={state.result} title="Imported courses" />
          <CsvFilePicker
            label="Import another file"
            variant="outline"
            onChoose={chooseFile}
          />
        </>
      )}
    </div>
  );
}
