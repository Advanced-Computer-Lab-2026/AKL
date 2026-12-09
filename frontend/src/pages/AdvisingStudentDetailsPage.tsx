import { Link, useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import { Button } from "@/components/ui/button";
import {
  AcademicProfileCard,
  AdvisingInfoCard,
  useAdvisingStudent,
} from "@/features/advising-students";
import { AdvisingSummaryCard } from "@/features/advising-summary";
import { advisorChatPath } from "@/lib/routes";

/**
 * The Details tab of an advising student (Reqs 39, 59). View only. It loads the
 * student every time it opens, so a status changed on the Schedule tab (and
 * its "last updated" time) is current when you come back here.
 */
export function AdvisingStudentDetailsPage() {
  const { studentId = "" } = useParams();
  const { status, student, errorMessage, retry } =
    useAdvisingStudent(studentId);

  return (
    <div className="flex flex-col gap-5">
      {status === "loading" && <IconLoader label="Loading student details" />}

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
          <div className="flex justify-end">
            <Button variant="outline" size="lg" render={<Link to={advisorChatPath(student.id)} />}>
              Message student
            </Button>
          </div>
          <AdvisingInfoCard student={student} />
          <AdvisingSummaryCard studentId={student.id} />
          <AcademicProfileCard student={student} />
        </>
      )}
    </div>
  );
}
