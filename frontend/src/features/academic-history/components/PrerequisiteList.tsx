import type { CourseSummary } from "../types";

interface PrerequisiteListProps {
  prerequisites: CourseSummary[];
}

/** Prerequisite course codes as small chips, or "None". */
export function PrerequisiteList({ prerequisites }: PrerequisiteListProps) {
  if (prerequisites.length === 0) {
    return <span className="text-muted-foreground">None</span>;
  }

  return (
    <ul className="flex flex-wrap gap-1">
      {prerequisites.map(({ courseId, courseCode, name }) => (
        <li
          key={courseId}
          title={name}
          className="rounded-full bg-pill px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-pill-foreground"
        >
          {courseCode}
        </li>
      ))}
    </ul>
  );
}
