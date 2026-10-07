interface TotalCreditsSummaryProps {
  totalCreditHours: number;
}

export function TotalCreditsSummary({
  totalCreditHours,
}: TotalCreditsSummaryProps) {
  return (
    <div className="flex items-baseline justify-between gap-4 rounded-xl bg-muted px-4 py-3">
      <span className="text-sm font-semibold">
        Total registered credit hours
      </span>
      <span className="font-heading text-3xl font-semibold tabular-nums">
        {totalCreditHours}
      </span>
    </div>
  );
}
