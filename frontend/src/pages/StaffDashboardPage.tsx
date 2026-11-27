import {
  AdminDashboardView,
  AdvisorDashboardView,
} from "@/features/staff-dashboard";
import { useAuth } from "@/hooks/useAuth";

export function StaffDashboardPage() {
  const { user, token } = useAuth();

  if (!user || !token) return null;

  return user.role === "ADVISOR" ? (
    <AdvisorDashboardView token={token} />
  ) : (
    <AdminDashboardView token={token} />
  );
}
