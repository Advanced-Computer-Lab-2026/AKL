import * as React from "react";
import { ClockPlus, GraduationCap, UserCheck } from "lucide-react";

import {
  WorkActionCard,
  type WorkActionItem,
} from "@/components/WorkActionCard";
import {
  fetchExtraHoursRequests,
  type ExtraHoursRequestRow,
} from "@/features/extra-hours";
import {
  fetchSubmittedPlans,
  type SubmittedPlanRow,
} from "@/features/graduation-plans";
import { fetchRemovalRequests } from "@/features/academic-history";
import { fetchSlotChangeRequests } from "@/features/slot-changes";
import {
  fetchDirectoryStudents,
  type DirectoryStudent,
} from "@/features/student-directory";
import { COORDINATOR_EXTRA_HOURS_ROUTE } from "@/lib/navigation";
import {
  COORDINATOR_GRADUATION_PLANS_PATH,
  graduationPlanReviewPath,
  slotChangesPath,
} from "@/lib/routes";

import {
  CompactStaffHero,
  StaffDashboardHeader,
  type CompactHeroShortcut,
} from "./StaffDashboardHero";
import { StaffNotificationsCard } from "./StaffNotificationsCard";

/**
 * Single-screen Coordinator dashboard:
 * - Top row: compact overview hero (2 cols, with quick buttons for the 3 secondary queues)
 *   paired beside a compact student-style Notifications card (1 col)
 * - Bottom row: 3 primary queue cards (Unassigned Advising, Extra Hours, Graduation Plans)
 */
export function CoordinatorDashboardView({ token }: { token: string }) {
  const [students, setStudents] = React.useState<DirectoryStudent[]>([]);
  const [loadingStudents, setLoadingStudents] = React.useState(true);

  const [removalTotal, setRemovalTotal] = React.useState(0);
  const [loadingRemovals, setLoadingRemovals] = React.useState(true);

  const [extraHoursRequests, setExtraHoursRequests] = React.useState<
    ExtraHoursRequestRow[]
  >([]);
  const [extraHoursTotal, setExtraHoursTotal] = React.useState(0);
  const [loadingExtraHours, setLoadingExtraHours] = React.useState(true);

  const [slotChangeTotal, setSlotChangeTotal] = React.useState(0);
  const [loadingSlotChanges, setLoadingSlotChanges] = React.useState(true);

  const [graduationPlans, setGraduationPlans] = React.useState<
    SubmittedPlanRow[]
  >([]);
  const [graduationPlansTotal, setGraduationPlansTotal] = React.useState(0);
  const [loadingPlans, setLoadingPlans] = React.useState(true);

  React.useEffect(() => {
    let isCancelled = false;
    setLoadingStudents(true);
    setLoadingRemovals(true);
    setLoadingExtraHours(true);
    setLoadingSlotChanges(true);
    setLoadingPlans(true);

    fetchDirectoryStudents(token)
      .catch((): DirectoryStudent[] => [])
      .then((res) => {
        if (!isCancelled) setStudents(res);
      })
      .finally(() => {
        if (!isCancelled) setLoadingStudents(false);
      });

    fetchRemovalRequests(token, "?status=PENDING&page=1&limit=1")
      .catch(() => ({ meta: { total: 0 } }))
      .then((res) => {
        if (!isCancelled) setRemovalTotal(res.meta.total);
      })
      .finally(() => {
        if (!isCancelled) setLoadingRemovals(false);
      });

    fetchExtraHoursRequests(token, "decision=PENDING&page=1&limit=5")
      .catch(() => ({
        items: [] as ExtraHoursRequestRow[],
        meta: { total: 0 },
      }))
      .then((res) => {
        if (isCancelled) return;
        setExtraHoursRequests(res.items);
        setExtraHoursTotal(res.meta.total);
      })
      .finally(() => {
        if (!isCancelled) setLoadingExtraHours(false);
      });

    fetchSlotChangeRequests(token, "status=PENDING&page=1&limit=1")
      .catch(() => ({ meta: { total: 0 } }))
      .then((res) => {
        if (!isCancelled) setSlotChangeTotal(res.meta.total);
      })
      .finally(() => {
        if (!isCancelled) setLoadingSlotChanges(false);
      });

    fetchSubmittedPlans(token, "status=SUBMITTED&page=1&limit=5")
      .catch(() => ({ items: [] as SubmittedPlanRow[], meta: { total: 0 } }))
      .then((res) => {
        if (isCancelled) return;
        setGraduationPlans(res.items);
        setGraduationPlansTotal(res.meta.total);
      })
      .finally(() => {
        if (!isCancelled) setLoadingPlans(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [token]);

  const unfinalizedAdvising = students.filter(
    (s) =>
      s.studentProfile?.studentType === "ADVISING" &&
      s.studentProfile?.workflowStatus !== "PROCESSED",
  );

  const unassignedAdvising = students.filter(
    (s) =>
      s.studentProfile?.studentType === "ADVISING" &&
      !s.studentProfile?.assignedAdvisor,
  );

  const isLoading =
    loadingStudents ||
    loadingRemovals ||
    loadingExtraHours ||
    loadingSlotChanges ||
    loadingPlans;

  const totalPending =
    unassignedAdvising.length +
    removalTotal +
    extraHoursTotal +
    slotChangeTotal +
    graduationPlansTotal;

  const shortcutQueues: CompactHeroShortcut[] = [
    {
      label: "Unfinalized advising schedules",
      count: unfinalizedAdvising.length,
      to: "/coordinator/students?studentType=ADVISING&onlyPendingWork=true",
    },
    {
      label: "Course removal requests",
      count: removalTotal,
      to: "/coordinator/removal-requests?status=PENDING",
    },
    {
      label: "Slot-change requests",
      count: slotChangeTotal,
      to: `${slotChangesPath("COORDINATOR")}?status=PENDING`,
    },
  ];

  const unassignedItems: WorkActionItem[] = unassignedAdvising
    .slice(0, 3)
    .map((s) => ({
      id: s.id,
      title: s.fullName,
      subtitle: `${s.studentProfile?.studentId ?? "—"} · Sem ${s.studentProfile?.currentSemester ?? "—"}`,
      badge: "Unassigned",
      badgeTone: "urgent",
      href: `/coordinator/students/${encodeURIComponent(s.id)}`,
    }));

  const extraHoursItems: WorkActionItem[] = extraHoursRequests
    .slice(0, 3)
    .map((req) => {
      const stId = req.student?.studentProfile?.studentId ?? "";
      const params = new URLSearchParams({ decision: "PENDING" });
      if (stId) params.set("studentId", stId);
      return {
        id: req._id,
        title: req.student?.fullName ?? "Student",
        subtitle: stId || req.requestedBy?.fullName || "Extra hours",
        badge: `+${req.requestedHours}h`,
        badgeTone: "urgent",
        href: `${COORDINATOR_EXTRA_HOURS_ROUTE}?${params.toString()}`,
      };
    });

  const planItems: WorkActionItem[] = graduationPlans
    .slice(0, 3)
    .map((plan) => ({
      id: plan.id,
      title: plan.student?.fullName ?? "Student",
      subtitle: `${plan.student?.studentId ?? "—"} · ${plan.courseCount} courses`,
      badge: "Review",
      badgeTone: "urgent",
      href: graduationPlanReviewPath(plan.id),
    }));

  return (
    <div className="flex flex-1 flex-col gap-4">
      <StaffDashboardHeader compact />

      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-3 lg:grid-rows-[minmax(12.5rem,0.85fr)_minmax(16.5rem,1.15fr)]">
        <CompactStaffHero
          eyebrow="Coordinator overview"
          headline={
            isLoading
              ? "Loading advising & request queues…"
              : totalPending > 0
                ? `${totalPending} item${totalPending === 1 ? "" : "s"} awaiting coordinator review`
                : "All coordinator queues are clear"
          }
          summary={`${students.length} total students · ${unfinalizedAdvising.length} advising schedules in progress`}
          pendingCount={totalPending}
          isLoading={isLoading}
          shortcuts={shortcutQueues}
        />

        <StaffNotificationsCard variant="compact" />

        <WorkActionCard
          compact
          title="Unassigned Advising Students"
          subtitle="Advising students needing an advisor assignment"
          icon={UserCheck}
          items={unassignedItems}
          totalCount={unassignedAdvising.length}
          emptyMessage="Every advising student has an assigned advisor."
          href="/coordinator/students?studentType=ADVISING&assignedAdvisor=__UNASSIGNED__"
          isLoading={loadingStudents}
        />

        <WorkActionCard
          compact
          title="Extra-Hours Requests"
          subtitle="Credit hours above allowance awaiting approval"
          icon={ClockPlus}
          items={extraHoursItems}
          totalCount={extraHoursTotal}
          emptyMessage="No pending extra-hours requests."
          href={`${COORDINATOR_EXTRA_HOURS_ROUTE}?decision=PENDING`}
          isLoading={loadingExtraHours}
        />

        <WorkActionCard
          compact
          title="Graduation Plan Submissions"
          subtitle="Submitted graduation plans awaiting coordinator review"
          icon={GraduationCap}
          items={planItems}
          totalCount={graduationPlansTotal}
          emptyMessage="No graduation plans awaiting review."
          href={`${COORDINATOR_GRADUATION_PLANS_PATH}?status=SUBMITTED`}
          isLoading={loadingPlans}
        />
      </div>
    </div>
  );
}
