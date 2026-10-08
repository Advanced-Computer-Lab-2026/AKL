import { ArrowLeft } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router";

import { Button, buttonVariants } from "@/components/ui/button";
import { AcademicHistoryView } from "@/features/academic-history";
import { useAuth } from "@/hooks/useAuth";
import { ROLE_HOME } from "@/lib/auth-types";

const BACK_CLASSES = buttonVariants({
  variant: "outline",
  size: "lg",
  className: "self-start",
});

/** Advisors and coordinators viewing an advising student's history. */
export function StudentAcademicHistoryPage() {
  const { user } = useAuth();
  const { studentId = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  if (!user) return null;

  // Opened from a list: go back so its tab, page and search are kept.
  // Opened directly (no earlier page in the app): link to the list instead.
  const cameFromApp = location.key !== "default";

  return (
    <div className="flex flex-col gap-4">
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
        <Link to={`${ROLE_HOME[user.role]}/students`} className={BACK_CLASSES}>
          <ArrowLeft />
          Back to students
        </Link>
      )}
      <AcademicHistoryView target={{ kind: "student", studentId }} />
    </div>
  );
}
