import { useOutletContext } from "react-router";

import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import {
  AcademicProfileCard,
  AdvisingInfoCard,
  type AdvisingStudentResource,
} from "@/features/advising-students";

/**
 * The Details tab of an advising student (Req 39). View only. The student is
 * loaded by the page around the tabs, which hands it down.
 */
export function AdvisingStudentDetailsPage() {
  const { status, student, errorMessage, retry } =
    useOutletContext<AdvisingStudentResource>();

  return (
    <div className="flex flex-col gap-5">
      {status === "loading" && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Spinner label="Loading student details" />
          Loading student details…
        </p>
      )}

      {status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{errorMessage}</Alert>
          <Button variant="outline" size="lg" onClick={retry}>
            Try again
          </Button>
        </div>
      )}

      {status === "ready" && student && (
        <>
          <AdvisingInfoCard student={student} />
          <AcademicProfileCard student={student} />
        </>
      )}
    </div>
  );
}
