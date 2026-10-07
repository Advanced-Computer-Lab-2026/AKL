import { Navigate, Outlet } from "react-router";

import { useAuth } from "@/hooks/useAuth";
import { ROLE_HOME } from "@/lib/auth-types";

/** Sends logged-in users to their dashboard instead of the login page. */
export function PublicOnlyRoute() {
  const { user } = useAuth();

  if (user) {
    return <Navigate to={ROLE_HOME[user.role]} replace />;
  }

  return <Outlet />;
}
