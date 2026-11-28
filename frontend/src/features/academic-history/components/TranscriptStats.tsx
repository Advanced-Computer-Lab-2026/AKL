import { formatGpa } from "../labels";

interface TranscriptStatsProps {
  gpa: number | null;
  gpaThroughTerm: number | null;
  completedCreditHours: number;
  termName: string;
  hours: { passed: number; attempted: number };
}

export function TranscriptStats({
  gpa,
  gpaThroughTerm,
  completedCreditHours,
  termName,
  hours,
}: TranscriptStatsProps) {
  const stats = [
    { label: "Cumulative GPA", value: formatGpa(gpa), note: "All semesters" },
    {
      label: "Cumulative GPA by semester",
      value: formatGpa(gpaThroughTerm),
      note: `Up to ${termName}`,
    },
    {
      label: "Credit hours passed",
      value: `${hours.passed} / ${hours.attempted}`,
      note: `In ${termName}`,
    },
    {
      label: "Completed credit hours",
      value: String(completedCreditHours),
      note: "All semesters",
    },
  ];

  return (
    <dl className="flex flex-col gap-4 lg:min-h-76 lg:[container-type:size]">
      {stats.map(({ label, value, note }) => (
        <div
          key={label}
          className="flex min-h-16 flex-1 flex-col justify-center rounded-2xl border border-border bg-card px-5 py-2"
        >
          <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {label}
          </dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
          <dd className="text-sm text-muted-foreground [@container(max-height:28rem)]:hidden">
            {note}
          </dd>
        </div>
      ))}
    </dl>
  );
}
