import * as React from "react";
import { toast } from "sonner";

import { setUnauthorizedHandler } from "@/lib/api";
import { fetchCurrentUser, loginRequest } from "@/lib/auth-api";
import { AuthContext } from "@/lib/auth-context";
import { connectScheduleUpdates } from "@/lib/scheduleUpdates";
import {
  clearSession,
  readSession,
  recordLastLogout,
  writeSession,
  type Session,
} from "@/lib/session";

interface AuthState {
  session: Session | null;
  status: "loading" | "ready";
}

function initialState(): AuthState {
  const session = readSession();
  return { session, status: session ? "loading" : "ready" };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AuthState>(initialState);
  const [storedToken] = React.useState(() => state.session?.token ?? null);
  // The token currently in use. Lets a late /me response know if the user
  // logged out or switched accounts while it was in flight.
  const activeToken = React.useRef(storedToken);
  const liveToken = state.session?.token;
  const liveRole = state.session?.user.role;
  React.useEffect(() => {
    if (liveToken && liveRole === "STUDENT") return connectScheduleUpdates(liveToken);
  }, [liveToken, liveRole]);

  const logout = React.useCallback(() => {
    if (state.session?.user?.id) {
      recordLastLogout(state.session.user.id);
    }
    activeToken.current = null;
    clearSession();
    toast.dismiss();
    setState({ session: null, status: "ready" });
  }, [state.session]);

  React.useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // Show the stored user right away, then refresh it from the server.
  // A 401/403 clears the session through the unauthorized handler.
  React.useEffect(() => {
    if (!storedToken) return undefined;

    let isCancelled = false;
    fetchCurrentUser(storedToken)
      .then(({ user }) => {
        if (isCancelled || activeToken.current !== storedToken) return;
        const session = { token: storedToken, user };
        writeSession(session);
        setState({ session, status: "ready" });
      })
      .catch(() => {
        if (isCancelled) return;
        setState((current) => ({ ...current, status: "ready" }));
      });

    return () => {
      isCancelled = true;
    };
  }, [storedToken]);

  const login = React.useCallback(
    async (
      email: string,
      password: string,
      beforeCommit?: () => Promise<void> | void,
    ) => {
      const session = await loginRequest(email, password);
      if (beforeCommit) {
        await beforeCommit();
      }
      activeToken.current = session.token;
      writeSession(session);
      setState({ session, status: "ready" });
      return session.user;
    },
    [],
  );

  const value = React.useMemo(
    () => ({
      user: state.session?.user ?? null,
      token: state.session?.token ?? null,
      status: state.status,
      login,
      logout,
    }),
    [state, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
