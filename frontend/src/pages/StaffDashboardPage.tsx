import { SectionCard } from "@/components/SectionCard";
import { useAuth } from "@/hooks/useAuth";
import { ROLE_LABEL } from "@/lib/auth-types";

export function StaffDashboardPage() {
  const { user } = useAuth();

  if (!user) return null;

  return (
    <SectionCard
      title={`${ROLE_LABEL[user.role]} dashboard`}
      className="max-w-2xl"
    >
      <dl className="flex flex-col gap-3 text-base">
        <div>
          <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Name
          </dt>
          <dd>{user.fullName}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Role
          </dt>
          <dd>{ROLE_LABEL[user.role]}</dd>
        </div>
      </dl>
      <p className="mt-5 text-sm text-muted-foreground">
        Your tools will appear here as features are built.
      </p>
    </SectionCard>
  );
}
