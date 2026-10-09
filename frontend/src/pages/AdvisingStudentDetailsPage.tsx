import { ArrowLeft } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  AcademicProfileCard,
  AdvisingInfoCard,
  useAdvisingStudent,
} from "@/features/advising-students";
import { ROLE_HOME } from "@/lib/auth-types";
import { studentAcademicHistoryPath } from "@/lib/routes";

const LINK_BUTTON = buttonVariants({ variant: "outline", size: "lg" });

/** An advisor opening any advising student from the list (Req 39). View only. */
export function AdvisingStudentDetailsPage() {
  const { studentId = "" } = useParams();
  const { status, student, errorMessage, retry } =
    useAdvisingStudent(studentId);
  const location = useLocation();
  const navigate = useNavigate();

  // Opened from the list: go back so its search, filters and page are kept.
  // Opened directly (no earlier page in the app): link to the list instead.
  const cameFromApp = location.key !== "default";

  return (
    <div className="flex max-w-[min(100%,64rem)] flex-col gap-5">
      {cameFromApp ? (
        <Button
          variant="outline"
          size="lg"
          className="self-start"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft />
          Back to students
        </Button>
      ) : (
        <Link
          to={`${ROLE_HOME.ADVISOR}/students`}
          className={`${LINK_BUTTON} self-start`}
        >
          <ArrowLeft />
          Back to students
        </Link>
      )}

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
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-heading text-3xl font-semibold">
                {student.fullName}
              </h1>
              <p className="mt-1 text-muted-foreground">
                {student.studentId && (
                  <span className="tabular-nums">{student.studentId}</span>
                )}
                {student.studentId && " · "}
                <a
                  href={`mailto:${student.email}`}
                  className="underline-offset-4 hover:underline"
                >
                  {student.email}
                </a>
              </p>
            </div>
            <Link
              to={studentAcademicHistoryPath("ADVISOR", student.id)}
              className={LINK_BUTTON}
            >
              Academic history
            </Link>
          </header>

          <AdvisingInfoCard student={student} />
          <AcademicProfileCard student={student} />
        </>
      )}
    </div>
  );
}
