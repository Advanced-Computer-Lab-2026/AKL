import * as React from "react";
import { Navigate, Outlet } from "react-router";
import { toast } from "sonner";

import { useAuth } from "@/hooks/useAuth";
import { ROLE_HOME } from "@/lib/auth-types";

/** Sends logged-in users to their dashboard instead of the login page. */
export function PublicOnlyRoute() {
  const { user } = useAuth();

  React.useEffect(() => {
    if (!user) {
      // Dismiss any lingering account notifications while not signed in.
      // System-related alerts triggered while on public pages remain unaffected.
      toast.dismiss();
    }
  }, [user]);

  if (user) {
    return <Navigate to={ROLE_HOME[user.role]} replace />;
  }

  return <Outlet />;
}
