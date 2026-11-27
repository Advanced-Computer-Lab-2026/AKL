import { SectionCard } from "@/components/SectionCard";

export interface ProfileRow {
  label: string;
  value: React.ReactNode;
}

interface ProfileCardProps {
  title: string;
  rows: ProfileRow[];
}

/** A titled card of stacked label and value pairs. */
export function ProfileCard({ title, rows }: ProfileCardProps) {
  return (
    <SectionCard title={title}>
      <dl className="flex flex-1 flex-col justify-evenly gap-4">
        {rows.map((row) => (
          <div key={row.label} className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">{row.label}</dt>
            <dd className="text-base font-semibold break-words tabular-nums">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </SectionCard>
  );
}
