import { CoordinatorDashboardView } from "@/features/staff-dashboard";
import { useAuth } from "@/hooks/useAuth";

export function CoordinatorDashboardPage() {
  const { token } = useAuth();

  if (!token) return null;

  return <CoordinatorDashboardView token={token} />;
}
