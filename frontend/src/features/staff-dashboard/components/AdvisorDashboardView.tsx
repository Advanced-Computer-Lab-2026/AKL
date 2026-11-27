import * as React from "react";
import { ClipboardCheck, GraduationCap, Replace } from "lucide-react";

import {
  WorkActionCard,
  type WorkActionItem,
} from "@/components/WorkActionCard";
import {
  fetchAdvisingStudents,
  NO_FILTERS,
  type AdvisingStudent,
} from "@/features/advising-students";
import {
  fetchGraduationCandidates,
  type GraduationCandidate,
} from "@/features/graduation-plans";
import {
  fetchSlotChangeRequests,
  type SlotChangeRow,
} from "@/features/slot-changes";
import {
  GRADUATION_PLANS_PATH,
  advisingStudentDetailsPath,
  graduationPlanEditorPath,
  slotChangeRequestPath,
  slotChangesPath,
} from "@/lib/routes";

import {
  CompactStaffHero,
  StaffDashboardHeader,
  type CompactHeroShortcut,
} from "./StaffDashboardHero";
import { StaffNotificationsCard } from "./StaffNotificationsCard";

/**
 * Single-screen Advisor dashboard:
 * - Top row: compact overview hero (2 cols, with shortcuts for unfinalized schedules
 *   & assigned students) beside a compact Notifications card (1 col)
 * - Bottom row: 3 action cards (Blocked Schedules, Slot Requests, Graduation Plans)
 */
export function AdvisorDashboardView({ token }: { token: string }) {
  const [students, setStudents] = React.useState<AdvisingStudent[]>([]);
  const [loadingStudents, setLoadingStudents] = React.useState(true);

  const [slotChanges, setSlotChanges] = React.useState<SlotChangeRow[]>([]);
  const [slotChangeTotal, setSlotChangeTotal] = React.useState(0);
  const [loadingSlotChanges, setLoadingSlotChanges] = React.useState(true);

  const [candidates, setCandidates] = React.useState<GraduationCandidate[]>([]);
  const [loadingCandidates, setLoadingCandidates] = React.useState(true);

  React.useEffect(() => {
    let isCancelled = false;
    setLoadingStudents(true);
    setLoadingSlotChanges(true);
    setLoadingCandidates(true);

    fetchAdvisingStudents(token, {
      filters: { ...NO_FILTERS, advisor: ["me"] },
      page: 1,
      pageSize: 50,
    })
      .catch(() => ({ items: [] as AdvisingStudent[] }))
      .then((res) => {
        if (!isCancelled) setStudents(res.items);
      })
      .finally(() => {
        if (!isCancelled) setLoadingStudents(false);
      });

    fetchSlotChangeRequests(token, "status=PENDING&page=1&limit=5")
      .catch(() => ({ items: [] as SlotChangeRow[], meta: { total: 0 } }))
      .then((res) => {
        if (isCancelled) return;
        setSlotChanges(res.items);
        setSlotChangeTotal(res.meta.total);
      })
      .finally(() => {
        if (!isCancelled) setLoadingSlotChanges(false);
      });

    fetchGraduationCandidates(token, {
      search: "",
      page: 1,
      pageSize: 50,
    })
      .catch(() => ({ items: [] as GraduationCandidate[] }))
      .then((res) => {
        if (!isCancelled) setCandidates(res.items);
      })
      .finally(() => {
        if (!isCancelled) setLoadingCandidates(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [token]);

  const unfinalizedStudents = students.filter(
    (s) => s.workflowStatus !== "PROCESSED",
  );
  const blockedOnAdvisor = students.filter(
    (s) => s.blockingStep?.by === "ADVISOR",
  );
  const actionableCandidates = candidates.filter(
    (c) => !c.plan || c.plan.status === "DRAFT",
  );

  const isLoading = loadingStudents || loadingSlotChanges || loadingCandidates;
  const totalPending =
    blockedOnAdvisor.length + slotChangeTotal + actionableCandidates.length;

  const shortcutQueues: CompactHeroShortcut[] = [
    {
      label: "Unfinalized advising schedules",
      count: unfinalizedStudents.length,
      to: "/advisor/students?advisor=me",
    },
    {
      label: "Assigned advising students",
      count: students.length,
      to: "/advisor/students?advisor=me",
    },
  ];

  const blockedItems: WorkActionItem[] = blockedOnAdvisor
    .slice(0, 3)
    .map((s) => ({
      id: s.id,
      title: s.fullName,
      subtitle: s.blockingStep?.text ?? "Awaiting advisor review",
      badge: "Action needed",
      badgeTone: "urgent",
      href: advisingStudentDetailsPath(s.id),
    }));

  const slotItems: WorkActionItem[] = slotChanges.slice(0, 3).map((req) => ({
    id: req.id,
    title: req.student?.fullName ?? "Student",
    subtitle: `${req.course?.code ?? "Course"} · ${req.slotType}`,
    badge: req.currentSlot ? `G${req.currentSlot.groupNumber}` : "Pending",
    badgeTone: "urgent",
    href: slotChangeRequestPath("ADVISOR", req.id),
  }));

  const planItems: WorkActionItem[] = actionableCandidates
    .slice(0, 3)
    .map((c) => ({
      id: c.id,
      title: c.fullName,
      subtitle: `${c.studentId ?? "—"} · Sem ${c.currentSemester}`,
      badge:
        c.plan?.decision === "REJECTED"
          ? "Rejected"
          : c.plan
            ? "Draft"
            : "No plan",
      badgeTone: "urgent",
      href: graduationPlanEditorPath(c.id),
    }));

  return (
    <div className="flex flex-1 flex-col gap-4">
      <StaffDashboardHeader compact />

      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-3 lg:grid-rows-[minmax(12.5rem,0.85fr)_minmax(16.5rem,1.15fr)]">
        <CompactStaffHero
          eyebrow="Advisor overview"
          headline={
            isLoading
              ? "Loading your advising workspace…"
              : totalPending > 0
                ? `${totalPending} advising item${totalPending === 1 ? "" : "s"} awaiting your attention`
                : "All advising queues are caught up"
          }
          summary={`${students.length} assigned advising student${students.length === 1 ? "" : "s"} · ${unfinalizedStudents.length} schedule${unfinalizedStudents.length === 1 ? "" : "s"} still in progress`}
          pendingCount={totalPending}
          isLoading={isLoading}
          shortcuts={shortcutQueues}
        />

        <StaffNotificationsCard variant="compact" />

        <WorkActionCard
          compact
          title="Schedules Awaiting My Action"
          subtitle="Assigned students blocked on advisor draft or review"
          icon={ClipboardCheck}
          items={blockedItems}
          totalCount={blockedOnAdvisor.length}
          emptyMessage="No student schedules are blocked on your review."
          href="/advisor/students?advisor=me"
          isLoading={loadingStudents}
        />

        <WorkActionCard
          compact
          title="Pending Slot-Change Requests"
          subtitle="Requests from your students to change a slot group"
          icon={Replace}
          items={slotItems}
          totalCount={slotChangeTotal}
          emptyMessage="No pending slot-change requests from your students."
          href={`${slotChangesPath("ADVISOR")}?status=PENDING`}
          isLoading={loadingSlotChanges}
        />

        <WorkActionCard
          compact
          title="Graduation Plans to Prepare"
          subtitle="Semester 9+ students needing a graduation plan"
          icon={GraduationCap}
          items={planItems}
          totalCount={actionableCandidates.length}
          emptyMessage="All eligible students have submitted graduation plans."
          href={GRADUATION_PLANS_PATH}
          isLoading={loadingCandidates}
        />
      </div>
    </div>
  );
}
