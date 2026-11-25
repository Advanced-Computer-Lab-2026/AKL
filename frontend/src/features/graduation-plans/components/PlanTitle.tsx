import { StandingBadge } from "@/features/student-profile/components/StandingBadge";

interface PlanTitleProps {
  name: string;
  /** On probation, every term is held to the student's reduced allowance, so it's flagged by the name. */
  isProbation: boolean;
}

/** The plan page's title: the student's name, with the probation badge when it applies. */
export function PlanTitle({ name, isProbation }: PlanTitleProps) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      {name}
      {isProbation && <StandingBadge standing="PROBATION" />}
    </span>
  );
}
