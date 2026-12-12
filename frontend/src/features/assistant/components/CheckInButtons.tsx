import { Button } from "@/components/ui/button";

interface CheckInButtonsProps {
  onAnswer: (yes: boolean) => void;
}

/** Yes / No thanks under "Want me to check if anything needs you?". */
export function CheckInButtons({ onAnswer }: CheckInButtonsProps) {
  return (
    <div className="flex flex-wrap gap-2 pt-1">
      <Button type="button" size="sm" onClick={() => onAnswer(true)}>
        Yes, check
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={() => onAnswer(false)}>
        No thanks
      </Button>
    </div>
  );
}
