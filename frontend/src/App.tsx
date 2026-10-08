import { Navigate, Route, Routes } from "react-router";

import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { PublicOnlyRoute } from "@/components/PublicOnlyRoute";
import { ROLE_HOME, type Role } from "@/lib/auth-types";
import { PROFILE_ROUTE } from "@/lib/navigation";
import { ForgotPasswordPage } from "@/pages/ForgotPasswordPage";
import { GroupScheduleEditorPage } from "@/pages/GroupScheduleEditorPage";
import { GroupSchedulesPage } from "@/pages/GroupSchedulesPage";
import { LoginPage } from "@/pages/LoginPage";
import { ScheduleTemplateEditorPage } from "@/pages/ScheduleTemplateEditorPage";
import { ScheduleTemplatesPage } from "@/pages/ScheduleTemplatesPage";
import { Profile } from "@/pages/Profile";
import { StaffDashboardPage } from "@/pages/StaffDashboardPage";
import { StudentSchedulePage } from "@/pages/StudentSchedulePage";
import { StudentDirectoryPage } from "@/pages/StudentDirectoryPage";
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

      <Route element={<ProtectedRoute roles={["STUDENT", ...STAFF_ROLES]} />}>
        <Route element={<AppShell />}>
          <Route path={PROFILE_ROUTE} element={<Profile />} />
        </Route>
      </Route>

      {STAFF_ROLES.map((role) => (
        <Route key={role} element={<ProtectedRoute roles={[role]} />}>
          <Route element={<AppShell />}>
            <Route path={ROLE_HOME[role]} element={<StaffDashboardPage />} />
            {(role === "COORDINATOR" || role === "ADMINISTRATOR") && (
              <>
                <Route
                  path={
                    role === "COORDINATOR"
                      ? "/coordinator/students"
                      : "/admin/users"
                  }
                  element={<StudentDirectoryPage />}
                />
                <Route
                  path={
                    role === "COORDINATOR"
                      ? "/coordinator/students/:studentId/schedule"
                      : "/admin/users/:studentId/schedule"
                  }
                  element={<StudentSchedulePage />}
                />
              </>
            )}
            {role === "COORDINATOR" && (
              <>
                <Route
                  path="/coordinator/group-schedules"
                  element={<GroupSchedulesPage />}
                />
                <Route
                  path="/coordinator/group-schedules/new"
                  element={<GroupScheduleEditorPage />}
                />
                <Route
                  path="/coordinator/group-schedules/:groupId"
                  element={<GroupScheduleEditorPage />}
                />
                <Route
                  path="/coordinator/schedule-templates"
                  element={<ScheduleTemplatesPage />}
                />
                <Route
                  path="/coordinator/schedule-templates/new"
                  element={<ScheduleTemplateEditorPage />}
                />
                <Route
                  path="/coordinator/schedule-templates/:templateId"
                  element={<ScheduleTemplateEditorPage />}
                />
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
