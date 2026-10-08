import { Navigate, Route, Routes } from "react-router";

import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { PublicOnlyRoute } from "@/components/PublicOnlyRoute";
import { ROLE_HOME, type Role } from "@/lib/auth-types";
import { ForgotPasswordPage } from "@/pages/ForgotPasswordPage";
import { LoginPage } from "@/pages/LoginPage";
import { StaffDashboardPage } from "@/pages/StaffDashboardPage";
import { StudentDirectoryPage } from "@/pages/StudentDirectoryPage";
import { StudentCoursesPage } from "@/pages/StudentCoursesPage";
import { StudentDashboardPage } from "@/pages/StudentDashboardPage";
import { AdvisorManagementPage } from "@/features/advisor-management/components/AdvisorManagementPage";
import { StudentAssignmentPage } from "@/features/advisor-management/components/StudentAssignmentPage";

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
          <Route
            path={`${ROLE_HOME.STUDENT}/courses`}
            element={<StudentCoursesPage />}
          />
        </Route>
      </Route>

      {STAFF_ROLES.map((role) => (
        <Route key={role} element={<ProtectedRoute roles={[role]} />}>
          <Route element={<AppShell />}>
            <Route path={ROLE_HOME[role]} element={<StaffDashboardPage />} />
            {(role === "COORDINATOR" || role === "ADMINISTRATOR") && (
              <Route
                path={
                  role === "COORDINATOR"
                    ? "/coordinator/students"
                    : "/admin/users"
                }
                element={<StudentDirectoryPage />}
              />
            )}
            {role === "COORDINATOR" && (
              <>
                <Route path="/coordinator/advisors" element={<AdvisorManagementPage />} />
                <Route path="/coordinator/assignment" element={<StudentAssignmentPage />} />
              </>
            )}
          </Route>
        </Route>
      ))}

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
