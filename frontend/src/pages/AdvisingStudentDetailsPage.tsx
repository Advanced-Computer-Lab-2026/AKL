import { useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import {
  AcademicProfileCard,
  AdvisingInfoCard,
  useAdvisingStudent,
} from "@/features/advising-students";

/**
 * The Details tab of an advising student (Req 39). View only. It loads the
 * student every time it opens, so a status changed on the Schedule tab (and
 * its "last updated" time) is current when you come back here.
 */
export function AdvisingStudentDetailsPage() {
  const { studentId = "" } = useParams();
  const { status, student, errorMessage, retry } =
    useAdvisingStudent(studentId);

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
