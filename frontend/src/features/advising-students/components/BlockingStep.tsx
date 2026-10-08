interface BlockingStepProps {
  step: string | null;
}

export function BlockingStep({ step }: BlockingStepProps) {
  if (!step) {
    return (
      <span className="text-muted-foreground">
        <span aria-hidden="true">—</span>
        <span className="sr-only">None</span>
      </span>
    );
  }
  return <span>{step}</span>;
}
