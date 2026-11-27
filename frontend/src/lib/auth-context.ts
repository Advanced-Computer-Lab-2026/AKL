import * as React from "react";

import type { AuthUser } from "@/lib/auth-types";

export interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  /** "loading" while a stored session is being re-checked with the server */
  status: "loading" | "ready";
  login: (
    email: string,
    password: string,
    beforeCommit?: () => Promise<void> | void,
  ) => Promise<AuthUser>;
  logout: () => void;
}

export const AuthContext = React.createContext<AuthContextValue | undefined>(
  undefined,
);
