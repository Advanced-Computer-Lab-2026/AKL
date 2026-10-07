import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
}

export function Logo({ className }: LogoProps) {
  return (
    <span
      className={cn(
        "font-heading text-3xl leading-none font-semibold tracking-tight",
        className,
      )}
    >
      Jadwal
    </span>
  );
}
