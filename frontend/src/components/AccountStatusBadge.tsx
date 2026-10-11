import { StatusPill } from "@/components/StatusPill";

interface AccountStatusBadgeProps {
  isActive: boolean;
}

/** A student's account state, in the same on/off colours as every other done/undone status. */
export function AccountStatusBadge({ isActive }: AccountStatusBadgeProps) {
  return (
    <StatusPill tone={isActive ? "on" : "off"}>
      {isActive ? "Active" : "Inactive"}
    </StatusPill>
  );
}
