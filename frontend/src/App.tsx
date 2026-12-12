import { ExtraHoursPage } from "@/pages/ExtraHoursPage";
import * as React from "react";
import { Navigate, Route, Routes } from "react-router";

import { AppShell } from "@/components/AppShell";
import { IconLoader } from "@/components/IconLoader";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { PublicOnlyRoute } from "@/components/PublicOnlyRoute";
import { MyExtraHoursView } from "@/features/extra-hours";
import {
  FindTutorsView,
  PartnersView,
  SessionsView,
  TeachingView,
} from "@/features/peer-tutoring";
import { RoomBoardView, RoomRequestsView } from "@/features/room-reservations";
import { WalletView } from "@/features/wallet";
import { useDismissLoadingScreen } from "@/hooks/useDismissLoadingScreen";
import { ROLE_HOME, type Role } from "@/lib/auth-types";
import { CAMPUS_MAP_PATH } from "@/lib/campusRooms";
import {
  ADMIN_COURSES_ROUTE,
  ADMIN_OFFERINGS_ROUTE,
  ADMIN_TERMS_ROUTE,
  COORDINATOR_EXTRA_HOURS_ROUTE,
  NOTIFICATIONS_ROUTE,
  PROFILE_ROUTE,
} from "@/lib/navigation";
import {
  ADMIN_SCHEDULES_PATH,
  ADMIN_EXTRA_HOURS_FINANCIAL_RECORDS_PATH,
  ADMIN_EXTRA_HOURS_CHARGES_REQUESTS_PATH,
  ADMIN_FINANCE_PATH,
  ADVISING_STUDENT_DETAILS_ROUTE,
  COORDINATOR_EXTRA_HOURS_FINANCIAL_RECORDS_PATH,
  COORDINATOR_EXTRA_HOURS_CHARGES_REQUESTS_PATH,
  COORDINATOR_FINANCE_PATH,
  COORDINATOR_EXIT_EXAMS_PATH,
  COORDINATOR_ROOM_REQUESTS_PATH,
  COORDINATOR_TUTOR_REQUESTS_PATH,
  COORDINATOR_GRADUATION_PLANS_PATH,
  COORDINATOR_SCHEDULE_HISTORY_PATH,
  EXTRA_HOURS_REQUEST_ROUTE,
  GRADUATION_PLAN_EDITOR_ROUTE,
  GRADUATION_PLAN_REVIEW_ROUTE,
  GRADUATION_PLANS_PATH,
  MY_ACADEMIC_HISTORY_PATH,
  MY_TRANSCRIPT_PATH,
  MY_GRADUATION_PLAN_PATH,
  MY_ROOM_RESERVATION_PATH,
  MY_PREFERENCES_PATH,
  MY_FINANCIALS_PATH,
  OLD_WALLET_PATH,
  MY_SWITCH_GROUPS_PATH,
  PEER_PARTNERS_PATH,
  PEER_SESSION_ROUTE,
  PEER_SESSIONS_PATH,
  PEER_TEACHING_PATH,
  PEER_TUTOR_ROUTE,
  MESSAGES_ROUTE,
  PEER_TUTORING_PATH,
  slotChangeRequestRoute,
  slotChangesPath,
  STUDENT_RECORD_PAGES,
} from "@/lib/routes";
import { AcademicTermEditorPage } from "@/pages/AcademicTermEditorPage";
import { AcademicTermsPage } from "@/pages/AcademicTermsPage";
import { AdminSchedulesPage } from "@/pages/AdminSchedulesPage";
import { AdvisingStudentDetailsPage } from "@/pages/AdvisingStudentDetailsPage";
import { AdvisingStudentsPage } from "@/pages/AdvisingStudentsPage";
import { CourseCataloguePage } from "@/pages/CourseCataloguePage";
import { CourseEditorPage } from "@/pages/CourseEditorPage";
import { CourseImportPage } from "@/pages/CourseImportPage";
import { CourseOfferingsPage } from "@/pages/CourseOfferingsPage";
import { CourseOfferingEditorPage } from "@/pages/CourseOfferingEditorPage";
import { CoordinatorDashboardPage } from "@/pages/CoordinatorDashboardPage";
import { CoordinatorGraduationPlansPage } from "@/pages/CoordinatorGraduationPlansPage";
import { ExitExamRequestsPage } from "@/pages/ExitExamRequestsPage";
import { ExtraHoursRequestsPage } from "@/pages/ExtraHoursRequestsPage";
import { ExtraHoursFinancialRecordsPage } from "@/pages/ExtraHoursFinancialRecordsPage";
import { FinancePage } from "@/pages/FinancePage";
import { ForgotPasswordPage } from "@/pages/ForgotPasswordPage";
import { GraduationPlanEditorPage } from "@/pages/GraduationPlanEditorPage";
import { GraduationPlanReviewPage } from "@/pages/GraduationPlanReviewPage";
import { GraduationPlansPage } from "@/pages/GraduationPlansPage";
import { GroupScheduleEditorPage } from "@/pages/GroupScheduleEditorPage";
import { GroupSchedulesPage } from "@/pages/GroupSchedulesPage";
import { LoginPage } from "@/pages/LoginPage";
import { MyGraduationPlanPage } from "@/pages/MyGraduationPlanPage";
import { MyPreferencesPage } from "@/pages/MyPreferencesPage";
import { MyRecordsPage } from "@/pages/MyRecordsPage";
import { Profile } from "@/pages/Profile";
import { DraftSchedulePage } from "@/pages/DraftSchedulePage";
import { ScheduleTemplateEditorPage } from "@/pages/ScheduleTemplateEditorPage";
import { ScheduleHistoryPage } from "@/pages/ScheduleHistoryPage";
import { ScheduleTemplatesPage } from "@/pages/ScheduleTemplatesPage";
import { SlotChangeRequestPage } from "@/pages/SlotChangeRequestPage";
import { SlotChangeRequestsPage } from "@/pages/SlotChangeRequestsPage";
import { StaffDashboardPage } from "@/pages/StaffDashboardPage";
import { MySchedulePage } from "@/pages/MySchedulePage";
import { StudentCoursesPage } from "@/pages/StudentCoursesPage";
import { StudentDashboardPage } from "@/pages/StudentDashboardPage";
import { StudentDetailsPage } from "@/pages/StudentDetailsPage";
import { StudentDirectoryPage } from "@/pages/StudentDirectoryPage";
import { StudentRecordsPage } from "@/pages/StudentRecordsPage";
import { StudentWorkspaceLayout } from "@/pages/StudentWorkspaceLayout";
import { FinancialsPage } from "@/pages/FinancialsPage";
import { SwitchGroupsPage } from "@/pages/SwitchGroupsPage";
import { StudentSchedulePage } from "@/pages/StudentSchedulePage";
import { AdvisorManagementPage } from "@/pages/AdvisorManagementPage";
import { RemovalRequestsPage } from "@/pages/RemovalRequestsPage";
import { RequestExtraHoursPage } from "@/pages/RequestExtraHoursPage";
import { StudentAdvisorPage } from "@/pages/StudentAdvisorPage";
import { MessagesPage } from "@/pages/MessagesPage";
import { NotificationsPage } from "@/pages/NotificationsPage";
import { PeerSessionPage } from "@/pages/PeerSessionPage";
import { PeerTutoringPage } from "@/pages/PeerTutoringPage";
import { PeerTutorPage } from "@/pages/PeerTutorPage";
import { ReserveRoomPage } from "@/pages/ReserveRoomPage";
import { RoomRequestsPage } from "@/pages/RoomRequestsPage";
import { TutorRequestsPage } from "@/pages/TutorRequestsPage";

// The 3D campus map brings three.js, so it loads only when someone opens it.
const CampusMapPage = React.lazy(() =>
  import("@/pages/CampusMapPage").then((m) => ({ default: m.CampusMapPage })),
);

const STAFF_ROLES: readonly Role[] = [
  "ADVISOR",
  "COORDINATOR",
  "ADMINISTRATOR",
];

export function App() {
  useDismissLoadingScreen();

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
          <Route
            path={`${ROLE_HOME.STUDENT}/schedule`}
            element={<MySchedulePage />}
          />
          <Route
            path={MY_ACADEMIC_HISTORY_PATH}
            element={<MyRecordsPage page="academic-history" />}
          />
          <Route
            path={MY_TRANSCRIPT_PATH}
            element={<MyRecordsPage page="transcript" />}
          />
          <Route
            path={MY_GRADUATION_PLAN_PATH}
            element={<MyGraduationPlanPage />}
          />
          <Route path={MY_PREFERENCES_PATH} element={<MyPreferencesPage />} />
          <Route path={MY_FINANCIALS_PATH} element={<FinancialsPage />}>
            <Route index element={<WalletView />} />
            <Route path="extra-hours" element={<MyExtraHoursView />} />
          </Route>
          <Route
            path={OLD_WALLET_PATH}
            element={<Navigate to={MY_FINANCIALS_PATH} replace />}
          />
          <Route path={MY_SWITCH_GROUPS_PATH} element={<SwitchGroupsPage />} />
          <Route path={MY_ROOM_RESERVATION_PATH} element={<ReserveRoomPage />} />
          <Route path="/student/advisor" element={<StudentAdvisorPage />} />
          <Route path={PEER_TUTORING_PATH} element={<PeerTutoringPage />}>
            <Route index element={<FindTutorsView />} />
            <Route path={PEER_SESSIONS_PATH} element={<SessionsView />} />
            <Route path={PEER_TEACHING_PATH} element={<TeachingView />} />
            <Route path={PEER_PARTNERS_PATH} element={<PartnersView />} />
          </Route>
          <Route path={PEER_TUTOR_ROUTE} element={<PeerTutorPage />} />
          <Route path={PEER_SESSION_ROUTE} element={<PeerSessionPage />} />
          <Route
            path={CAMPUS_MAP_PATH}
            element={
              <React.Suspense fallback={<IconLoader label="Loading the campus map" />}>
                <CampusMapPage />
              </React.Suspense>
            }
          />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={["STUDENT", ...STAFF_ROLES]} />}>
        <Route element={<AppShell />}>
          <Route path="/extra-hours" element={<ExtraHoursPage />} />
          <Route path={PROFILE_ROUTE} element={<Profile />} />
          <Route path={NOTIFICATIONS_ROUTE} element={<NotificationsPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={["STUDENT", ...STAFF_ROLES]} />}>
        <Route element={<AppShell />}>
          <Route path={MESSAGES_ROUTE} element={<MessagesPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={["ADVISOR"]} />}>
        <Route element={<AppShell />}>
          <Route
            path={`${ROLE_HOME.ADVISOR}/students`}
            element={<AdvisingStudentsPage />}
          />
          <Route
            path={slotChangesPath("ADVISOR")}
            element={<SlotChangeRequestsPage />}
          />
          <Route
            path={slotChangeRequestRoute("ADVISOR")}
            element={<SlotChangeRequestPage />}
          />
          <Route
            path={GRADUATION_PLANS_PATH}
            element={<GraduationPlansPage />}
          />
          <Route
            path={GRADUATION_PLAN_EDITOR_ROUTE}
            element={<GraduationPlanEditorPage />}
          />
          <Route
            path={ADVISING_STUDENT_DETAILS_ROUTE}
            element={<StudentWorkspaceLayout />}
          >
            <Route index element={<AdvisingStudentDetailsPage />} />
            <Route path="schedule" element={<StudentSchedulePage />} />
            {/* Advisors get every record tab, Extra hours included: it is where they request extra hours (#83). */}
            {STUDENT_RECORD_PAGES.map((page) => (
              <Route
                key={page}
                path={page}
                element={<StudentRecordsPage page={page} />}
              />
            ))}
          </Route>
          <Route
            path={`${ROLE_HOME.ADVISOR}/students/:studentId/schedule/edit`}
            element={<DraftSchedulePage />}
          />
          <Route
            path={EXTRA_HOURS_REQUEST_ROUTE}
            element={<RequestExtraHoursPage />}
          />
        </Route>
      </Route>

      {STAFF_ROLES.map((role) => (
        <Route key={role} element={<ProtectedRoute roles={[role]} />}>
          <Route element={<AppShell />}>
            <Route
              path={ROLE_HOME[role]}
              element={
                role === "COORDINATOR" ? (
                  <CoordinatorDashboardPage />
                ) : (
                  <StaffDashboardPage />
                )
              }
            />
            {(role === "COORDINATOR" || role === "ADMINISTRATOR") && (
              <>
                <Route
                  path={
                    role === "COORDINATOR"
                      ? "/coordinator/students"
                      : "/admin/students"
                  }
                  element={<StudentDirectoryPage />}
                />
                <Route
                  path={
                    role === "COORDINATOR"
                      ? "/coordinator/students/:studentId"
                      : "/admin/students/:studentId"
                  }
                  element={<StudentWorkspaceLayout />}
                >
                  <Route index element={<StudentDetailsPage />} />
                  <Route path="schedule" element={<StudentSchedulePage />} />
                  <Route
                    path="schedule-history"
                    element={<ScheduleHistoryPage />}
                  />
                  {role === "COORDINATOR" &&
                    STUDENT_RECORD_PAGES.map((page) => (
                      <Route
                        key={page}
                        path={page}
                        element={<StudentRecordsPage page={page} />}
                      />
                    ))}
                  {role === "ADMINISTRATOR" && (
                    <Route
                      path="extra-hours"
                      element={<StudentRecordsPage page="extra-hours" />}
                    />
                  )}
                </Route>
              </>
            )}
            {role === "COORDINATOR" && (
              <>
                <Route
                  path={COORDINATOR_FINANCE_PATH}
                  element={
                    <FinancePage
                      recordsPath={COORDINATOR_EXTRA_HOURS_FINANCIAL_RECORDS_PATH}
                      chargesRequestsPath={COORDINATOR_EXTRA_HOURS_CHARGES_REQUESTS_PATH}
                    />
                  }
                >
                  <Route
                    index
                    element={
                      <Navigate
                        to="extra-hours-financial-records"
                        replace
                      />
                    }
                  />
                  <Route
                    path="extra-hours-financial-records"
                    element={<ExtraHoursFinancialRecordsPage />}
                  />
                  <Route
                    path="charges-requests"
                    element={<ExtraHoursRequestsPage financeView />}
                  />
                </Route>
                <Route
                  path="/coordinator/extra-hours/financial-records"
                  element={
                    <Navigate
                      to={COORDINATOR_EXTRA_HOURS_FINANCIAL_RECORDS_PATH}
                      replace
                    />
                  }
                />
                <Route
                  path={COORDINATOR_SCHEDULE_HISTORY_PATH}
                  element={<ScheduleHistoryPage />}
                />
                <Route
                  path="/coordinator/students/:studentId/schedule/edit"
                  element={<DraftSchedulePage />}
                />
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
                <Route
                  path="/coordinator/advisors"
                  element={<AdvisorManagementPage />}
                />
              </>
            )}
            {role === "ADMINISTRATOR" && (
              <>
                <Route
                  path={ADMIN_FINANCE_PATH}
                  element={
                    <FinancePage
                      recordsPath={ADMIN_EXTRA_HOURS_FINANCIAL_RECORDS_PATH}
                      chargesRequestsPath={ADMIN_EXTRA_HOURS_CHARGES_REQUESTS_PATH}
                    />
                  }
                >
                  <Route
                    index
                    element={
                      <Navigate
                        to="extra-hours-financial-records"
                        replace
                      />
                    }
                  />
                  <Route
                    path="extra-hours-financial-records"
                    element={<ExtraHoursFinancialRecordsPage />}
                  />
                  <Route
                    path="charges-requests"
                    element={<ExtraHoursRequestsPage financeView />}
                  />
                </Route>
                <Route
                  path="/admin/extra-hours/financial-records"
                  element={
                    <Navigate
                      to={ADMIN_EXTRA_HOURS_FINANCIAL_RECORDS_PATH}
                      replace
                    />
                  }
                />
                <Route
                  path={ADMIN_SCHEDULES_PATH}
                  element={<AdminSchedulesPage />}
                >
                  <Route
                    index
                    element={<Navigate to="history" replace />}
                  />
                  <Route
                    path="history"
                    element={<ScheduleHistoryPage />}
                  />
                </Route>
                <Route
                  path={ADMIN_TERMS_ROUTE}
                  element={<AcademicTermsPage />}
                />
                <Route
                  path={`${ADMIN_TERMS_ROUTE}/new`}
                  element={<AcademicTermEditorPage />}
                />
                <Route
                  path={`${ADMIN_TERMS_ROUTE}/:termId`}
                  element={<AcademicTermEditorPage />}
                />
                <Route
                  path={ADMIN_COURSES_ROUTE}
                  element={<CourseCataloguePage />}
                />
                <Route
                  path={`${ADMIN_COURSES_ROUTE}/new`}
                  element={<CourseEditorPage />}
                />
                <Route
                  path={`${ADMIN_COURSES_ROUTE}/import`}
                  element={<CourseImportPage />}
                />
                <Route
                  path={`${ADMIN_COURSES_ROUTE}/:courseId`}
                  element={<CourseEditorPage />}
                />
                <Route
                  path={ADMIN_OFFERINGS_ROUTE}
                  element={<CourseOfferingsPage />}
                />
                <Route
                  path={`${ADMIN_OFFERINGS_ROUTE}/new`}
                  element={<CourseOfferingEditorPage />}
                />
                <Route
                  path={`${ADMIN_OFFERINGS_ROUTE}/:offeringId`}
                  element={<CourseOfferingEditorPage />}
                />
              </>
            )}
            {role === "COORDINATOR" && (
              <>
                <Route
                  path="/coordinator/removal-requests"
                  element={<RemovalRequestsPage />}
                />
                <Route
                  path={COORDINATOR_EXTRA_HOURS_ROUTE}
                  element={<ExtraHoursRequestsPage />}
                />
                <Route
                  path={slotChangesPath("COORDINATOR")}
                  element={<SlotChangeRequestsPage />}
                />
                <Route
                  path={slotChangeRequestRoute("COORDINATOR")}
                  element={<SlotChangeRequestPage />}
                />
                <Route
                  path={COORDINATOR_GRADUATION_PLANS_PATH}
                  element={<CoordinatorGraduationPlansPage />}
                />
                <Route
                  path={GRADUATION_PLAN_REVIEW_ROUTE}
                  element={<GraduationPlanReviewPage />}
                />
                <Route
                  path={COORDINATOR_EXIT_EXAMS_PATH}
                  element={<ExitExamRequestsPage />}
                />
                <Route
                  path={COORDINATOR_ROOM_REQUESTS_PATH}
                  element={<RoomRequestsPage />}
                >
                  <Route index element={<RoomRequestsView />} />
                  <Route path="board" element={<RoomBoardView />} />
                </Route>
                <Route
                  path={COORDINATOR_TUTOR_REQUESTS_PATH}
                  element={<TutorRequestsPage />}
                />
                <Route
                  path="/coordinator/advisors"
                  element={<AdvisorManagementPage />}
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
