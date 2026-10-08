import { cn } from "@/lib/utils";

import type { AdvisingStudent } from "../api";

interface StudentIdentityProps {
  student: Pick<
    AdvisingStudent,
    "fullName" | "studentId" | "email" | "isActive"
  >;
}

/** Full name (with an "Inactive" tag when needed), student ID and GUC email. */
export function StudentIdentity({ student }: StudentIdentityProps) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={cn(
            "font-semibold",
            !student.isActive && "text-muted-foreground",
          )}
        >
          {student.fullName}
        </span>
        {!student.isActive && (
          <span className="rounded-full border border-border px-2 py-px text-xs font-semibold text-muted-foreground">
            Inactive
          </span>
        )}
      </div>
      <dl className="mt-0.5 text-sm text-muted-foreground">
        {student.studentId && (
          <div className="flex gap-1.5">
            <dt className="sr-only">Student ID</dt>
            <dd className="tabular-nums">{student.studentId}</dd>
          </div>
        )}
        <div className="flex min-w-0 gap-1.5">
          <dt className="sr-only">GUC email</dt>
          <dd className="min-w-0 truncate">
            <a
              href={`mailto:${student.email}`}
              className="rounded-sm underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {student.email}
            </a>
          </dd>
        </div>
      </dl>
    </div>
  );
}
