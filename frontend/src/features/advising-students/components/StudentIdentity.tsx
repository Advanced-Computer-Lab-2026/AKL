import { cn } from "@/lib/utils";

import type { AdvisingStudent } from "../api";

interface StudentIdentityProps {
  student: Pick<AdvisingStudent, "fullName" | "studentId" | "isActive">;
}

/** Name (with an "Inactive" tag when needed) and the student ID underneath. */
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
      {student.studentId && (
        <span className="text-sm text-muted-foreground tabular-nums">
          {student.studentId}
        </span>
      )}
    </div>
  );
}
