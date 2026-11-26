import { AccountStatusBadge } from "@/components/AccountStatusBadge";
import { Highlight } from "@/components/Highlight";
import { ROW_ACTION_CLASS, RowActionLabel } from "@/components/RowActionLabel";
import { TransitionLink } from "@/components/TransitionLink";
import { cn } from "@/lib/utils";

import type { AdvisingStudent } from "../api";

interface StudentIdentityProps {
  student: Pick<
    AdvisingStudent,
    "fullName" | "studentId" | "email" | "isActive"
  >;
  /** Current search, to highlight what matched. */
  search: string;
  /** When set, the name links to the student's advising details (Req 39). */
  detailsHref?: string;
}

/** Full name (with an "Inactive" tag when needed), student ID and GUC email. */
export function StudentIdentity({
  student,
  search,
  detailsHref,
}: StudentIdentityProps) {
  const name = <Highlight text={student.fullName} search={search} />;

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "font-semibold",
            !student.isActive && "text-muted-foreground",
          )}
        >
          {detailsHref ? (
            <TransitionLink
              to={detailsHref}
              state={{ title: student.fullName }}
              sourceId={detailsHref}
              data-transition-source={detailsHref}
              data-row-action
              className={`${ROW_ACTION_CLASS} text-primary`}
            >
              <RowActionLabel>{name}</RowActionLabel>
            </TransitionLink>
          ) : (
            name
          )}
        </span>
        {!student.isActive && <AccountStatusBadge isActive={false} />}
      </div>
      <dl className="mt-0.5 text-sm text-muted-foreground">
        {student.studentId && (
          <div className="flex gap-1.5">
            <dt className="sr-only">Student ID</dt>
            <dd className="tabular-nums">
              <Highlight text={student.studentId} search={search} />
            </dd>
          </div>
        )}
        <div className="flex min-w-0 gap-1.5">
          <dt className="sr-only">GUC email</dt>
          <dd className="min-w-0 truncate">
            <a
              href={`mailto:${student.email}`}
              className="rounded-sm underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Highlight text={student.email} search={search} />
            </a>
          </dd>
        </div>
      </dl>
    </div>
  );
}
