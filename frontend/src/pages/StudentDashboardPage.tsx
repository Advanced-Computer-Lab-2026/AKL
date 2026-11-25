import * as React from "react";
import {
  ArrowLeftRight,
  Calendar,
  GraduationCap,
  History,
  SlidersHorizontal,
  Wallet,
} from "lucide-react";

import { Alert } from "@/components/Alert";
import {
  WorkActionCard,
  WorkActionGrid,
  type WorkActionItem,
} from "@/components/WorkActionCard";
import {
  fetchAcademicHistory,
  type AcademicHistory,
} from "@/features/academic-history";
import {
  fetchMyExtraHours,
  formatEgp,
  type MyRequestRecord,
} from "@/features/extra-hours";
import { fetchMyPlan, type MyAcceptedPlan } from "@/features/graduation-plans";
import {
  fetchMySchedule,
  scheduleGroupLabel,
  type ScheduleView,
  type SlotChangeRequestList,
  type WholeScheduleSwapRequest,
} from "@/features/schedule";
import {
  fetchMyPreferences,
  type MyPreferences,
} from "@/features/scheduling-preferences";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/api";
import type { StudentProfile } from "@/lib/auth-types";
import {
  MY_ACADEMIC_HISTORY_PATH,
  MY_EXTRA_HOURS_PATH,
  MY_GRADUATION_PLAN_PATH,
  MY_PREFERENCES_PATH,
  MY_SWITCH_GROUPS_PATH,
} from "@/lib/routes";

function formatStatus(status: string) {
  const text = status.toLowerCase().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function NormalStudentDashboard({
  token,
  profile,
}: {
  token: string;
  profile: StudentProfile;
}) {
  const [schedule, setSchedule] = React.useState<ScheduleView | null>(null);
  const [loadingSchedule, setLoadingSchedule] = React.useState(true);

  const [swapHistory, setSwapHistory] = React.useState<
    WholeScheduleSwapRequest[]
  >([]);
  const [openMatches, setOpenMatches] = React.useState<
    WholeScheduleSwapRequest[]
  >([]);
  const [loadingSwaps, setLoadingSwaps] = React.useState(true);

  React.useEffect(() => {
    let isCancelled = false;
    setLoadingSchedule(true);
    setLoadingSwaps(true);

    fetchMySchedule(token)
      .catch((): ScheduleView | null => null)
      .then((loadedSchedule) => {
        if (!isCancelled) setSchedule(loadedSchedule);
      })
      .finally(() => {
        if (!isCancelled) setLoadingSchedule(false);
      });

    Promise.all([
      apiRequest<WholeScheduleSwapRequest[]>("/schedules/me/swap-requests", {
        token,
      }).catch((): WholeScheduleSwapRequest[] => []),
      apiRequest<WholeScheduleSwapRequest[]>(
        "/schedules/me/swap-requests/open",
        { token },
      ).catch((): WholeScheduleSwapRequest[] => []),
    ])
      .then(([loadedHistory, loadedOpen]) => {
        if (isCancelled) return;
        setSwapHistory(loadedHistory);
        setOpenMatches(loadedOpen);
      })
      .finally(() => {
        if (!isCancelled) setLoadingSwaps(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [token]);

  const scheduleItems: WorkActionItem[] = [];
  if (!schedule || schedule.courses.length === 0) {
    scheduleItems.push({
      id: "no-schedule",
      title: "Awaiting group schedule assignment",
      subtitle: `Group ${profile.studyGroup || "—"}`,
      badge: "Pending",
      badgeTone: "urgent",
      href: "/student/schedule",
    });
  } else if (schedule.workflowStatus === "SWAP_REQUEST_OPEN") {
    scheduleItems.push({
      id: "swap-open",
      title: "Group swap request in progress",
      subtitle: scheduleGroupLabel(schedule) ?? "Current timetable",
      badge: "Swap open",
      badgeTone: "urgent",
      href: MY_SWITCH_GROUPS_PATH,
    });
  }

  const activeOwnRequests = swapHistory.filter((r) => r.status === "OPEN");
  const swapItems: WorkActionItem[] = [
    ...activeOwnRequests.map(
      (r): WorkActionItem => ({
        id: `own-${r.id}`,
        title: `My Request: Group ${r.current.groupNumber}`,
        subtitle: `Desired: Group ${r.desiredGroups.join(", ")}`,
        badge: "Open",
        badgeTone: "urgent",
        href: MY_SWITCH_GROUPS_PATH,
      }),
    ),
    ...openMatches.map(
      (r): WorkActionItem => ({
        id: `match-${r.id}`,
        title: `Available Match: Group ${r.current.groupNumber}`,
        subtitle: "Matches your registered courses",
        badge: "Accept",
        badgeTone: "urgent",
        href: MY_SWITCH_GROUPS_PATH,
      }),
    ),
  ];

  return (
    <WorkActionGrid>
      <WorkActionCard
        title="Schedule Status"
        subtitle="Your assigned group timetable for this term"
        icon={Calendar}
        items={scheduleItems}
        totalCount={scheduleItems.length}
        emptyMessage="Your weekly group timetable is assigned and ready."
        href="/student/schedule"
        isLoading={loadingSchedule}
      />

      <WorkActionCard
        title="Group Swap Requests"
        subtitle="Open swap requests and matching group timetables"
        icon={ArrowLeftRight}
        items={swapItems}
        totalCount={swapItems.length}
        emptyMessage="No open or matching group swap requests."
        href={MY_SWITCH_GROUPS_PATH}
        isLoading={loadingSwaps}
      />
    </WorkActionGrid>
  );
}

function AdvisingStudentDashboard({
  token,
  profile,
}: {
  token: string;
  profile: StudentProfile;
}) {
  const [prefs, setPrefs] = React.useState<MyPreferences | null>(null);
  const [loadingPrefs, setLoadingPrefs] = React.useState(true);

  const [schedule, setSchedule] = React.useState<ScheduleView | null>(null);
  const [slotChanges, setSlotChanges] =
    React.useState<SlotChangeRequestList | null>(null);
  const [loadingSchedule, setLoadingSchedule] = React.useState(true);

  const [extraHours, setExtraHours] = React.useState<MyRequestRecord[]>([]);
  const [loadingExtraHours, setLoadingExtraHours] = React.useState(true);

  const [history, setHistory] = React.useState<AcademicHistory | null>(null);
  const [loadingHistory, setLoadingHistory] = React.useState(true);

  const [plan, setPlan] = React.useState<MyAcceptedPlan | null>(null);
  const [loadingPlan, setLoadingPlan] = React.useState(true);

  React.useEffect(() => {
    let isCancelled = false;
    setLoadingPrefs(true);
    setLoadingSchedule(true);
    setLoadingExtraHours(true);
    setLoadingHistory(true);
    setLoadingPlan(true);

    fetchMyPreferences(token)
      .catch((): MyPreferences | null => null)
      .then((loadedPrefs) => {
        if (!isCancelled) setPrefs(loadedPrefs);
      })
      .finally(() => {
        if (!isCancelled) setLoadingPrefs(false);
      });

    Promise.all([
      fetchMySchedule(token).catch((): ScheduleView | null => null),
      apiRequest<SlotChangeRequestList>("/schedules/me/change-requests", {
        token,
      }).catch((): SlotChangeRequestList | null => null),
    ])
      .then(([loadedSchedule, loadedSlotChanges]) => {
        if (isCancelled) return;
        setSchedule(loadedSchedule);
        setSlotChanges(loadedSlotChanges);
      })
      .finally(() => {
        if (!isCancelled) setLoadingSchedule(false);
      });

    fetchMyExtraHours(token)
      .catch((): MyRequestRecord[] => [])
      .then((loadedExtraHours) => {
        if (!isCancelled) setExtraHours(loadedExtraHours);
      })
      .finally(() => {
        if (!isCancelled) setLoadingExtraHours(false);
      });

    fetchAcademicHistory({ kind: "self" }, token)
      .catch((): AcademicHistory | null => null)
      .then((loadedHistory) => {
        if (!isCancelled) setHistory(loadedHistory);
      })
      .finally(() => {
        if (!isCancelled) setLoadingHistory(false);
      });

    fetchMyPlan(token)
      .then((res) => res.plan)
      .catch((): MyAcceptedPlan | null => null)
      .then((loadedPlan) => {
        if (!isCancelled) setPlan(loadedPlan);
      })
      .finally(() => {
        if (!isCancelled) setLoadingPlan(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [token]);

  // 1. Scheduling Preferences
  const preferenceItems: WorkActionItem[] = [];
  if (
    prefs?.isOpen &&
    (!prefs.preferences || prefs.preferences.items.length === 0)
  ) {
    preferenceItems.push({
      id: "submit-prefs",
      title: "Submit term scheduling preferences",
      subtitle: prefs.term?.advisingDeadline
        ? `Deadline: ${new Date(prefs.term.advisingDeadline).toLocaleDateString("en-GB")}`
        : "Open for current term",
      badge: "Required",
      badgeTone: "urgent",
      href: MY_PREFERENCES_PATH,
    });
  }

  // 2. Schedule Review & Slot Changes
  const scheduleItems: WorkActionItem[] = [];
  const pendingSlotRequests =
    slotChanges?.requests.filter((r) => r.status === "PENDING") ?? [];

  if (!schedule || schedule.workflowStatus !== "PROCESSED") {
    scheduleItems.push({
      id: "schedule-unfinalized",
      title: schedule?.canRequestSlotChange
        ? "Review advisor draft schedule"
        : "Schedule not finalized yet",
      subtitle: formatStatus(
        schedule?.workflowStatus ?? profile.scheduleStatus ?? "NOT_STARTED",
      ),
      badge: schedule?.canRequestSlotChange ? "Review" : "Pending",
      badgeTone: "urgent",
      href: "/student/schedule",
    });
  }

  for (const req of pendingSlotRequests) {
    scheduleItems.push({
      id: req._id,
      title: `${req.course?.code ?? "Course"} · ${req.componentType}`,
      subtitle: req.preferenceNote || "Slot-change request pending",
      badge: "Pending",
      badgeTone: "urgent",
      href: "/student/schedule",
    });
  }

  // 3. Extra-Hours Fee Settlements
  const unsettledExtraHours = extraHours.filter(
    (rec) =>
      rec.request.decision === "APPROVED" &&
      (!rec.settlement ||
        (rec.settlement.status !== "PAID" &&
          rec.settlement.status !== "DEFERRED")),
  );
  const extraHoursItems: WorkActionItem[] = unsettledExtraHours
    .slice(0, 4)
    .map((rec) => ({
      id: rec.request._id,
      title: `+${rec.request.requestedHours} Extra Credit Hours`,
      subtitle: `${formatEgp(rec.request.amountCents)} · Pay or defer`,
      badge: "Settle",
      badgeTone: "urgent",
      href: MY_EXTRA_HOURS_PATH,
    }));

  // 4. Mandatory Retake Courses & Academic Standing
  const passedCodes = new Set(
    (history?.completedCourses ?? [])
      .filter((c) => c.status === "PASSED")
      .map((c) => c.courseCode),
  );
  const currentCodes = new Set(
    (history?.currentCourses ?? []).map((c) => c.courseCode),
  );
  const unscheduledMandatory = new Map<string, WorkActionItem>();

  if (
    profile.academicStanding === "PROBATION" &&
    (profile.consecutiveProbationSemesters ?? 0) >= 2
  ) {
    unscheduledMandatory.set("probation-warning", {
      id: "probation-warning",
      title: "Academic Probation Warning",
      subtitle: `${profile.consecutiveProbationSemesters} consecutive semesters`,
      badge: "Urgent",
      badgeTone: "urgent",
      href: MY_ACADEMIC_HISTORY_PATH,
    });
  }

  for (const c of history?.completedCourses ?? []) {
    if (
      (c.status === "FAILED" || c.status === "UNATTENDED") &&
      !passedCodes.has(c.courseCode) &&
      !currentCodes.has(c.courseCode) &&
      !unscheduledMandatory.has(c.courseCode)
    ) {
      unscheduledMandatory.set(c.courseCode, {
        id: c.courseId,
        title: `${c.courseCode} — ${c.name}`,
        subtitle: `${c.creditHours} credit hrs`,
        badge: c.status === "FAILED" ? "Failed" : "Unattended",
        badgeTone: "urgent",
        href: MY_ACADEMIC_HISTORY_PATH,
      });
    }
  }
  const mandatoryItems = [...unscheduledMandatory.values()];

  // 5. Graduation Plan
  const planItems: WorkActionItem[] = [];
  if (profile.currentSemester >= 9 && !plan) {
    planItems.push({
      id: "grad-plan-pending",
      title: "Graduation plan awaiting approval",
      subtitle: `Semester ${profile.currentSemester} · Coordinate with advisor`,
      badge: "Pending",
      badgeTone: "urgent",
      href: MY_GRADUATION_PLAN_PATH,
    });
  }

  return (
    <WorkActionGrid>
      <WorkActionCard
        title="Scheduling Preferences"
        subtitle="Preferred days, times, and groups for this term"
        icon={SlidersHorizontal}
        items={preferenceItems}
        totalCount={preferenceItems.length}
        emptyMessage="Your scheduling preferences are submitted."
        href={MY_PREFERENCES_PATH}
        isLoading={loadingPrefs}
      />

      <WorkActionCard
        title="Schedule & Slot Changes"
        subtitle="Review your timetable and track slot-change requests"
        icon={Calendar}
        items={scheduleItems}
        totalCount={scheduleItems.length}
        emptyMessage="Your advising schedule is finalized."
        href="/student/schedule"
        isLoading={loadingSchedule}
      />

      <WorkActionCard
        title="Extra-Hours Settlements"
        subtitle="Approved extra-hours fees awaiting payment or deferral"
        icon={Wallet}
        items={extraHoursItems}
        totalCount={unsettledExtraHours.length}
        emptyMessage="No extra-hours payments pending."
        href={MY_EXTRA_HOURS_PATH}
        isLoading={loadingExtraHours}
      />

      <WorkActionCard
        title="Mandatory Courses & Standing"
        subtitle="Failed or unattended courses that must be retaken"
        icon={History}
        items={mandatoryItems}
        totalCount={mandatoryItems.length}
        emptyMessage="No unscheduled mandatory retake courses."
        href={MY_ACADEMIC_HISTORY_PATH}
        isLoading={loadingHistory}
      />

      <WorkActionCard
        title="Graduation Plan"
        subtitle="Term-by-term plan for your remaining courses"
        icon={GraduationCap}
        items={planItems}
        totalCount={planItems.length}
        emptyMessage={
          profile.currentSemester >= 9
            ? "Your graduation plan has been accepted."
            : "Graduation plans apply from semester 9 onwards."
        }
        href={MY_GRADUATION_PLAN_PATH}
        isLoading={loadingPlan}
      />
    </WorkActionGrid>
  );
}

export function StudentDashboardPage() {
  const { user, token } = useAuth();
  const profile = user?.studentProfile;

  if (!user || !profile || !token) {
    return (
      <Alert>
        Your student profile isn&apos;t available. Please contact your
        coordinator.
      </Alert>
    );
  }

  if (profile.studentType === "NORMAL") {
    return <NormalStudentDashboard token={token} profile={profile} />;
  }

  return <AdvisingStudentDashboard token={token} profile={profile} />;
}
