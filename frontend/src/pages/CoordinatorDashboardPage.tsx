import * as React from "react";
import {
  CalendarClock,
  ClockPlus,
  FileMinus,
  GraduationCap,
  Replace,
  UserCheck,
} from "lucide-react";

import {
  WorkActionCard,
  WorkActionGrid,
  type WorkActionItem,
} from "@/components/WorkActionCard";
import {
  fetchRemovalRequests,
  REMOVAL_REASON_LABEL,
  type RemovalRequestRow,
} from "@/features/academic-history";
import {
  fetchExtraHoursRequests,
  type ExtraHoursRequestRow,
} from "@/features/extra-hours";
import {
  fetchSubmittedPlans,
  type SubmittedPlanRow,
} from "@/features/graduation-plans";
import {
  fetchSlotChangeRequests,
  type SlotChangeRow,
} from "@/features/slot-changes";
import {
  fetchDirectoryStudents,
  formatDirectoryLabel,
  formatDirectoryMajor,
  type DirectoryStudent,
} from "@/features/student-directory";
import { useAuth } from "@/hooks/useAuth";
import { COORDINATOR_EXTRA_HOURS_ROUTE } from "@/lib/navigation";
import {
  COORDINATOR_GRADUATION_PLANS_PATH,
  graduationPlanReviewPath,
  slotChangeRequestPath,
  slotChangesPath,
} from "@/lib/routes";

export function CoordinatorDashboardPage() {
  const { token } = useAuth();
  const [students, setStudents] = React.useState<DirectoryStudent[]>([]);
  const [loadingStudents, setLoadingStudents] = React.useState(true);

  const [removalRequests, setRemovalRequests] = React.useState<
    RemovalRequestRow[]
  >([]);
  const [removalTotal, setRemovalTotal] = React.useState(0);
  const [loadingRemovals, setLoadingRemovals] = React.useState(true);

  const [extraHoursRequests, setExtraHoursRequests] = React.useState<
    ExtraHoursRequestRow[]
  >([]);
  const [extraHoursTotal, setExtraHoursTotal] = React.useState(0);
  const [loadingExtraHours, setLoadingExtraHours] = React.useState(true);

  const [slotChangeRequests, setSlotChangeRequests] = React.useState<
    SlotChangeRow[]
  >([]);
  const [slotChangeTotal, setSlotChangeTotal] = React.useState(0);
  const [loadingSlotChanges, setLoadingSlotChanges] = React.useState(true);

  const [graduationPlans, setGraduationPlans] = React.useState<
    SubmittedPlanRow[]
  >([]);
  const [graduationPlansTotal, setGraduationPlansTotal] = React.useState(0);
  const [loadingPlans, setLoadingPlans] = React.useState(true);

  React.useEffect(() => {
    if (!token) return;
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

    fetchRemovalRequests(token, "?status=PENDING&page=1&limit=10")
      .catch(() => ({ items: [] as RemovalRequestRow[], meta: { total: 0 } }))
      .then((res) => {
        if (isCancelled) return;
        setRemovalRequests(res.items);
        setRemovalTotal(res.meta.total);
      })
      .finally(() => {
        if (!isCancelled) setLoadingRemovals(false);
      });

    fetchExtraHoursRequests(token, "decision=PENDING&page=1&limit=10")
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

    fetchSlotChangeRequests(token, "status=PENDING&page=1&limit=10")
      .catch(() => ({ items: [] as SlotChangeRow[], meta: { total: 0 } }))
      .then((res) => {
        if (isCancelled) return;
        setSlotChangeRequests(res.items);
        setSlotChangeTotal(res.meta.total);
      })
      .finally(() => {
        if (!isCancelled) setLoadingSlotChanges(false);
      });

    fetchSubmittedPlans(token, "status=SUBMITTED&page=1&limit=10")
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

  const unfinalizedItems: WorkActionItem[] = unfinalizedAdvising
    .slice(0, 4)
    .map((s) => ({
      id: s.id,
      title: s.fullName,
      subtitle: `${s.studentProfile?.studentId ?? "—"} · ${formatDirectoryMajor(s.studentProfile?.major ?? "")}`,
      badge: formatDirectoryLabel(
        s.studentProfile?.workflowStatus ?? "NOT_STARTED",
      ),
      badgeTone:
        s.studentProfile?.blockingStep?.by === "COORDINATOR"
          ? "urgent"
          : "default",
      href: `/coordinator/students/${encodeURIComponent(s.id)}/schedule`,
    }));

  const unassignedItems: WorkActionItem[] = unassignedAdvising
    .slice(0, 4)
    .map((s) => ({
      id: s.id,
      title: s.fullName,
      subtitle: `${s.studentProfile?.studentId ?? "—"} · Sem ${s.studentProfile?.currentSemester ?? "—"}`,
      badge: "Unassigned",
      badgeTone: "urgent",
      href: `/coordinator/students/${encodeURIComponent(s.id)}`,
    }));

  const removalItems: WorkActionItem[] = removalRequests
    .slice(0, 4)
    .map((req) => {
      const searchKey =
        req.student?.studentId ?? req.course?.code ?? req.student?.fullName ?? "";
      const params = new URLSearchParams({ status: "PENDING" });
      if (searchKey) params.set("q", searchKey);
      return {
        id: req.id,
        title: req.student?.fullName ?? "Student",
        subtitle: `${req.course?.code ?? "Course"} · ${REMOVAL_REASON_LABEL[req.reason] ?? req.reason}`,
        badge: "Pending",
        badgeTone: "urgent",
        href: `/coordinator/removal-requests?${params.toString()}`,
      };
    });

  const extraHoursItems: WorkActionItem[] = extraHoursRequests
    .slice(0, 4)
    .map((req) => {
      const stId = req.student?.studentProfile?.studentId ?? "";
      const params = new URLSearchParams({ decision: "PENDING" });
      if (stId) params.set("studentId", stId);
      return {
        id: req._id,
        title: req.student?.fullName ?? "Student",
        subtitle:
          stId || req.requestedBy?.fullName || "Extra hours",
        badge: `+${req.requestedHours}h`,
        badgeTone: "urgent",
        href: `${COORDINATOR_EXTRA_HOURS_ROUTE}?${params.toString()}`,
      };
    });

  const slotChangeItems: WorkActionItem[] = slotChangeRequests
    .slice(0, 4)
    .map((req) => ({
      id: req.id,
      title: req.student?.fullName ?? "Student",
      subtitle: `${req.course?.code ?? "Course"} · ${req.slotType}`,
      badge: req.currentSlot ? `G${req.currentSlot.groupNumber}` : "Pending",
      badgeTone: "urgent",
      href: slotChangeRequestPath("COORDINATOR", req.id),
    }));

  const planItems: WorkActionItem[] = graduationPlans
    .slice(0, 4)
    .map((plan) => ({
      id: plan.id,
      title: plan.student?.fullName ?? "Student",
      subtitle: `${plan.student?.studentId ?? "—"} · ${plan.courseCount} courses`,
      badge: "Review",
      badgeTone: "urgent",
      href: graduationPlanReviewPath(plan.id),
    }));

  return (
    <WorkActionGrid>
      <WorkActionCard
        title="Unfinalized Advising Schedules"
        subtitle="Advising students whose schedules aren't finalized"
        icon={CalendarClock}
        items={unfinalizedItems}
        totalCount={unfinalizedAdvising.length}
        emptyMessage="All advising student schedules are finalized."
        href="/coordinator/students?studentType=ADVISING&onlyPendingWork=true"
        isLoading={loadingStudents}
      />

      <WorkActionCard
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
        title="Course Removal Requests"
        subtitle="Mandatory-course removal requests awaiting decision"
        icon={FileMinus}
        items={removalItems}
        totalCount={removalTotal}
        emptyMessage="No pending course removal requests."
        href="/coordinator/removal-requests?status=PENDING"
        isLoading={loadingRemovals}
      />

      <WorkActionCard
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
        title="Slot-Change Requests"
        subtitle="Student requests to move a lecture, tutorial, or lab"
        icon={Replace}
        items={slotChangeItems}
        totalCount={slotChangeTotal}
        emptyMessage="No pending slot-change requests."
        href={`${slotChangesPath("COORDINATOR")}?status=PENDING`}
        isLoading={loadingSlotChanges}
      />

      <WorkActionCard
        title="Graduation Plan Submissions"
        subtitle="Submitted graduation plans awaiting coordinator review"
        icon={GraduationCap}
        items={planItems}
        totalCount={graduationPlansTotal}
        emptyMessage="No graduation plans awaiting review."
        href={`${COORDINATOR_GRADUATION_PLANS_PATH}?status=SUBMITTED`}
        isLoading={loadingPlans}
      />
    </WorkActionGrid>
  );
}
