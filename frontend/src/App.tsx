import { Navigate, Route, Routes } from "react-router";

import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { PublicOnlyRoute } from "@/components/PublicOnlyRoute";
import { ROLE_HOME, type Role } from "@/lib/auth-types";
import { ForgotPasswordPage } from "@/pages/ForgotPasswordPage";
import { LoginPage } from "@/pages/LoginPage";
import { StaffDashboardPage } from "@/pages/StaffDashboardPage";
import { StudentDashboardPage } from "@/pages/StudentDashboardPage";

const STAFF_ROLES: readonly Role[] = [
  "ADVISOR",
  "COORDINATOR",
  "ADMINISTRATOR",
];

export function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route index element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      <Route element={<ProtectedRoute roles={["STUDENT"]} />}>
        <Route element={<AppShell />}>
          <Route path={ROLE_HOME.STUDENT} element={<StudentDashboardPage />} />
        </Route>
      </Route>

      {STAFF_ROLES.map((role) => (
        <Route key={role} element={<ProtectedRoute roles={[role]} />}>
          <Route element={<AppShell />}>
            <Route path={ROLE_HOME[role]} element={<StaffDashboardPage />} />
          </Route>
        </Route>
      ))}

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
