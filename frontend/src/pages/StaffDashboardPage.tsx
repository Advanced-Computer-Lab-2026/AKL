import * as React from "react";
import {
  CalendarClock,
  CalendarRange,
  ClipboardCheck,
  GraduationCap,
  Layers,
  Replace,
  Users,
  Wallet,
} from "lucide-react";

import {
  WorkActionCard,
  WorkActionGrid,
  type WorkActionItem,
} from "@/components/WorkActionCard";
import { fetchTerms, type AcademicTerm } from "@/features/academic-terms";
import {
  fetchAdvisingStudents,
  NO_FILTERS,
  type AdvisingStudent,
} from "@/features/advising-students";
import {
  fetchCourseOfferings,
  type CourseOffering,
} from "@/features/course-offerings";
import { formatEgp } from "@/features/extra-hours";
import {
  fetchExtraHoursFinancialRecords,
  type ExtraHoursFinancialRecord,
} from "@/features/extra-hours-financial-records";
import {
  fetchGraduationCandidates,
  type GraduationCandidate,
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
import { ADMIN_OFFERINGS_ROUTE, ADMIN_TERMS_ROUTE } from "@/lib/navigation";
import {
  ADMIN_EXTRA_HOURS_FINANCIAL_RECORDS_PATH,
  advisingStudentDetailsPath,
  GRADUATION_PLANS_PATH,
  graduationPlanEditorPath,
  slotChangeRequestPath,
  slotChangesPath,
} from "@/lib/routes";

function AdvisorDashboard({ token }: { token: string }) {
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

    fetchSlotChangeRequests(token, "status=PENDING&page=1&limit=10")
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

  const unfinalizedItems: WorkActionItem[] = unfinalizedStudents
    .slice(0, 4)
    .map((s) => ({
      id: s.id,
      title: s.fullName,
      subtitle: `${s.studentId ?? "—"} · ${formatDirectoryMajor(s.major ?? "")}`,
      badge: formatDirectoryLabel(s.workflowStatus),
      badgeTone: s.blockingStep?.by === "ADVISOR" ? "urgent" : "default",
      href: `/advisor/students/${encodeURIComponent(s.id)}/schedule`,
    }));

  const blockedItems: WorkActionItem[] = blockedOnAdvisor
    .slice(0, 4)
    .map((s) => ({
      id: s.id,
      title: s.fullName,
      subtitle: s.blockingStep?.text ?? "Awaiting advisor review",
      badge: "Action needed",
      badgeTone: "urgent",
      href: advisingStudentDetailsPath(s.id),
    }));

  const slotItems: WorkActionItem[] = slotChanges.slice(0, 4).map((req) => ({
    id: req.id,
    title: req.student?.fullName ?? "Student",
    subtitle: `${req.course?.code ?? "Course"} · ${req.slotType}`,
    badge: req.currentSlot ? `G${req.currentSlot.groupNumber}` : "Pending",
    badgeTone: "urgent",
    href: slotChangeRequestPath("ADVISOR", req.id),
  }));

  const planItems: WorkActionItem[] = actionableCandidates
    .slice(0, 4)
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
    <WorkActionGrid>
      <WorkActionCard
        title="Unfinalized Advising Schedules"
        subtitle="Your assigned students whose schedules aren't finalized"
        icon={CalendarClock}
        items={unfinalizedItems}
        totalCount={unfinalizedStudents.length}
        emptyMessage="All of your assigned students' schedules are finalized."
        href="/advisor/students?advisor=me"
        isLoading={loadingStudents}
      />

      <WorkActionCard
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
        title="Graduation Plans to Prepare"
        subtitle="Semester 9+ students needing a graduation plan"
        icon={GraduationCap}
        items={planItems}
        totalCount={actionableCandidates.length}
        emptyMessage="All eligible students have submitted graduation plans."
        href={GRADUATION_PLANS_PATH}
        isLoading={loadingCandidates}
      />
    </WorkActionGrid>
  );
}

function AdminDashboard({ token }: { token: string }) {
  const [terms, setTerms] = React.useState<AcademicTerm[]>([]);
  const [activeTermId, setActiveTermId] = React.useState<string>("");
  const [loadingTerms, setLoadingTerms] = React.useState(true);

  const [offerings, setOfferings] = React.useState<CourseOffering[]>([]);
  const [loadingOfferings, setLoadingOfferings] = React.useState(true);

  const [students, setStudents] = React.useState<DirectoryStudent[]>([]);
  const [loadingStudents, setLoadingStudents] = React.useState(true);

  const [financialRecords, setFinancialRecords] = React.useState<
    ExtraHoursFinancialRecord[]
  >([]);
  const [loadingFinancials, setLoadingFinancials] = React.useState(true);

  React.useEffect(() => {
    let isCancelled = false;
    setLoadingTerms(true);
    setLoadingOfferings(true);
    setLoadingStudents(true);
    setLoadingFinancials(true);

    fetchTerms(token)
      .catch((): AcademicTerm[] => [])
      .then(async (loadedTerms) => {
        if (isCancelled) return;
        setTerms(loadedTerms);
        setLoadingTerms(false);

        const currentOrFirst =
          loadedTerms.find((t) => t.status === "CURRENT") ??
          loadedTerms.find((t) => t.status === "UPCOMING") ??
          loadedTerms[0];

        if (currentOrFirst) {
          setActiveTermId(currentOrFirst.id);
          const loadedOfferings = await fetchCourseOfferings(
            token,
            currentOrFirst.id,
          ).catch((): CourseOffering[] => []);
          if (!isCancelled) {
            setOfferings(loadedOfferings);
          }
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setLoadingTerms(false);
          setLoadingOfferings(false);
        }
      });

    fetchDirectoryStudents(token)
      .catch((): DirectoryStudent[] => [])
      .then((loadedStudents) => {
        if (!isCancelled) setStudents(loadedStudents);
      })
      .finally(() => {
        if (!isCancelled) setLoadingStudents(false);
      });

    fetchExtraHoursFinancialRecords(token, "page=1&limit=30")
      .catch(() => ({
        items: [] as ExtraHoursFinancialRecord[],
      }))
      .then((financialRes) => {
        if (!isCancelled) setFinancialRecords(financialRes.items);
      })
      .finally(() => {
        if (!isCancelled) setLoadingFinancials(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [token]);

  const unpublishedOfferings = offerings.filter(
    (o) => o.publicationStatus === "UNPUBLISHED",
  );
  const slotlessOfferings = offerings.filter(
    (o) => (o.slots?.length ?? 0) === 0,
  );
  const unfinalizedStudents = students.filter(
    (s) =>
      (s.studentProfile?.studentType === "ADVISING" &&
        s.studentProfile?.workflowStatus !== "PROCESSED") ||
      s.studentProfile?.workflowStatus === "SWAP_REQUEST_OPEN",
  );
  const actionableTerms = terms.filter(
    (t) => t.status === "CURRENT" || t.status === "UPCOMING",
  );
  const pendingFinancials = financialRecords.filter(
    (r) =>
      r.status === "PROCESSING" ||
      r.status === "DEFERRED" ||
      r.status === "FAILED",
  );

  const offeringsBaseHref = activeTermId
    ? `${ADMIN_OFFERINGS_ROUTE}?term=${encodeURIComponent(activeTermId)}`
    : ADMIN_OFFERINGS_ROUTE;

  const unpublishedItems: WorkActionItem[] = unpublishedOfferings
    .slice(0, 4)
    .map((o) => {
      const offeringId = o.id || (o as unknown as { _id?: string })._id || "";
      return {
        id: offeringId,
        title: `${o.course?.code ?? "Course"} — ${o.course?.name ?? ""}`,
        subtitle: `${o.term?.season ?? ""} ${o.term?.academicYear ?? ""}`.trim(),
        badge: "Unpublished",
        badgeTone: "urgent",
        href: `${ADMIN_OFFERINGS_ROUTE}/${encodeURIComponent(offeringId)}?term=${encodeURIComponent(activeTermId)}`,
      };
    });

  const slotlessItems: WorkActionItem[] = slotlessOfferings
    .slice(0, 4)
    .map((o) => {
      const offeringId = o.id || (o as unknown as { _id?: string })._id || "";
      const instructorCount = o.instructors?.length ?? 0;
      return {
        id: offeringId,
        title: `${o.course?.code ?? "Course"} — ${o.course?.name ?? ""}`,
        subtitle: `${instructorCount} instructor${instructorCount === 1 ? "" : "s"}`,
        badge: "0 slots",
        badgeTone: "urgent",
        href: `${ADMIN_OFFERINGS_ROUTE}/${encodeURIComponent(offeringId)}?term=${encodeURIComponent(activeTermId)}`,
      };
    });

  const studentItems: WorkActionItem[] = unfinalizedStudents
    .slice(0, 4)
    .map((s) => ({
      id: s.id,
      title: s.fullName,
      subtitle: `${s.studentProfile?.studentId ?? "—"} · ${formatDirectoryMajor(s.studentProfile?.major ?? "")}`,
      badge: formatDirectoryLabel(
        s.studentProfile?.workflowStatus ?? "NOT_STARTED",
      ),
      badgeTone: "default",
      href: `/admin/students/${encodeURIComponent(s.id)}`,
    }));

  const termItems: WorkActionItem[] = actionableTerms.slice(0, 4).map((t) => ({
    id: t.id,
    title: `${t.season} ${t.academicYear}`,
    subtitle: `Advising deadline: ${t.advisingDeadline}`,
    badge: t.status,
    badgeTone: t.status === "CURRENT" ? "urgent" : "default",
    href: `${ADMIN_TERMS_ROUTE}/${encodeURIComponent(t.id)}`,
  }));

  const financialItems: WorkActionItem[] = pendingFinancials
    .slice(0, 4)
    .map((r) => {
      const params = new URLSearchParams({ status: r.status });
      const q = r.reference || r.student?.studentId || "";
      if (q) params.set("q", q);
      return {
        id: r.id,
        title: r.student?.fullName ?? "Student",
        subtitle: `${r.student?.studentId ?? "—"} · ${formatEgp(r.amountCents)}`,
        badge: r.status,
        badgeTone: r.status === "FAILED" ? "urgent" : "default",
        href: `${ADMIN_EXTRA_HOURS_FINANCIAL_RECORDS_PATH}?${params.toString()}`,
      };
    });

  return (
    <WorkActionGrid>
      <WorkActionCard
        title="Unpublished Course Offerings"
        subtitle="Term offerings waiting to be published"
        icon={Layers}
        items={unpublishedItems}
        totalCount={unpublishedOfferings.length}
        emptyMessage="All course offerings for this term are published."
        href={offeringsBaseHref}
        isLoading={loadingOfferings}
      />

      <WorkActionCard
        title="Offerings Missing Slots"
        subtitle="Course offerings with no timetable slots configured"
        icon={CalendarClock}
        items={slotlessItems}
        totalCount={slotlessOfferings.length}
        emptyMessage="Every course offering has timetable slots assigned."
        href={offeringsBaseHref}
        isLoading={loadingOfferings}
      />

      <WorkActionCard
        title="Unfinalized Student Schedules"
        subtitle="Students with open advising or swap workflows"
        icon={Users}
        items={studentItems}
        totalCount={unfinalizedStudents.length}
        emptyMessage="All student schedules are finalized."
        href="/admin/students?onlyPendingWork=true"
        isLoading={loadingStudents}
      />

      <WorkActionCard
        title="Active & Upcoming Terms"
        subtitle="Academic terms and advising/swap deadlines to review"
        icon={CalendarRange}
        items={termItems}
        totalCount={actionableTerms.length}
        emptyMessage="No active or upcoming terms require configuration."
        href={`${ADMIN_TERMS_ROUTE}?status=CURRENT,UPCOMING`}
        isLoading={loadingTerms}
      />

      <WorkActionCard
        title="Pending Financial Settlements"
        subtitle="Extra-hours settlements in processing, deferred, or failed"
        icon={Wallet}
        items={financialItems}
        totalCount={pendingFinancials.length}
        emptyMessage="No financial settlements require attention."
        href={ADMIN_EXTRA_HOURS_FINANCIAL_RECORDS_PATH}
        isLoading={loadingFinancials}
      />
    </WorkActionGrid>
  );
}

export function StaffDashboardPage() {
  const { user, token } = useAuth();

  if (!user || !token) return null;

  if (user.role === "ADVISOR") {
    return <AdvisorDashboard token={token} />;
  }

  return <AdminDashboard token={token} />;
}
