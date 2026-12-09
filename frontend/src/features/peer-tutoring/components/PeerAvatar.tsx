import { initials } from "@/lib/initials";
import { cn } from "@/lib/utils";

interface PeerAvatarProps {
  fullName: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE: Record<NonNullable<PeerAvatarProps["size"]>, string> = {
  sm: "size-9 text-xs",
  md: "size-11 text-sm",
  lg: "size-16 text-lg",
};

/** A student's initials in a round sage badge. */
export function PeerAvatar({ fullName, size = "md", className }: PeerAvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-course-2 font-semibold text-course-2-foreground",
        SIZE[size],
        className,
      )}
    >
      {initials(fullName)}
    </span>
  );
}
