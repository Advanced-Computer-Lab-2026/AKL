import { apiRequest } from "@/lib/api";
import type { AuthUser } from "@/lib/auth-types";

export function loginRequest(email: string, password: string) {
  return apiRequest<{ token: string; user: AuthUser }>("/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

export function fetchCurrentUser(token: string) {
  return apiRequest<{ user: AuthUser }>("/auth/me", { token });
}
