import { Navigate, Route, Routes } from "react-router";

import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { PublicOnlyRoute } from "@/components/PublicOnlyRoute";
import { ROLE_HOME, type Role } from "@/lib/auth-types";
import { AdvisingStudentsPage } from "@/pages/AdvisingStudentsPage";
import { ForgotPasswordPage } from "@/pages/ForgotPasswordPage";
import { LoginPage } from "@/pages/LoginPage";
import { StaffDashboardPage } from "@/pages/StaffDashboardPage";
import { StudentCoursesPage } from "@/pages/StudentCoursesPage";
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
      </Route>
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />

      <Route element={<ProtectedRoute roles={["STUDENT"]} />}>
        <Route element={<AppShell />}>
          <Route path={ROLE_HOME.STUDENT} element={<StudentDashboardPage />} />
          <Route
            path={`${ROLE_HOME.STUDENT}/courses`}
            element={<StudentCoursesPage />}
          />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={["ADVISOR"]} />}>
        <Route element={<AppShell />}>
          <Route
            path={`${ROLE_HOME.ADVISOR}/students`}
            element={<AdvisingStudentsPage />}
          />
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
