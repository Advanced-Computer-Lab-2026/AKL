import { Navigate, Outlet } from "react-router";

import { useAuth } from "@/hooks/useAuth";
import { ROLE_HOME, type Role } from "@/lib/auth-types";

interface ProtectedRouteProps {
  roles: readonly Role[];
}

/** Only lets in logged-in users with one of the given roles. */
export function ProtectedRoute({ roles }: ProtectedRouteProps) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (!roles.includes(user.role)) {
    return <Navigate to={ROLE_HOME[user.role]} replace />;
  }

  return <Outlet />;
}
