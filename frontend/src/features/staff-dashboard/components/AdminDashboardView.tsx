import * as React from "react";
import { CalendarClock, Layers, Wallet } from "lucide-react";

import {
  WorkActionCard,
  type WorkActionItem,
} from "@/components/WorkActionCard";
import { fetchTerms, type AcademicTerm } from "@/features/academic-terms";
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
  fetchDirectoryStudents,
  type DirectoryStudent,
} from "@/features/student-directory";
import { ADMIN_OFFERINGS_ROUTE, ADMIN_TERMS_ROUTE } from "@/lib/navigation";
import { ADMIN_EXTRA_HOURS_FINANCIAL_RECORDS_PATH } from "@/lib/routes";
import { formatTerm } from "@/lib/terms";

import {
  CompactStaffHero,
  StaffDashboardHeader,
  type CompactHeroShortcut,
} from "./StaffDashboardHero";
import { StaffNotificationsCard } from "./StaffNotificationsCard";

/**
 * Single-screen Administrator dashboard:
 * - Top row: compact overview hero (2 cols, with shortcuts for unfinalized
 *   student schedules & active/upcoming terms) beside a compact Notifications card (1 col)
 * - Bottom row: 3 operational queue cards (Unpublished Offerings, Missing Slots, Settlements)
 */
export function AdminDashboardView({ token }: { token: string }) {
  const [terms, setTerms] = React.useState<AcademicTerm[]>([]);
  const [activeTermId, setActiveTermId] = React.useState("");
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
          if (!isCancelled) setOfferings(loadedOfferings);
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
      .catch(() => ({ items: [] as ExtraHoursFinancialRecord[] }))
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

  const activeTerm =
    terms.find((t) => t.id === activeTermId) ??
    terms.find((t) => t.status === "CURRENT") ??
    terms[0];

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

  const isLoading =
    loadingTerms || loadingOfferings || loadingStudents || loadingFinancials;
  const totalAttention =
    unpublishedOfferings.length +
    slotlessOfferings.length +
    pendingFinancials.length;

  const offeringsBaseHref = activeTermId
    ? `${ADMIN_OFFERINGS_ROUTE}?term=${encodeURIComponent(activeTermId)}`
    : ADMIN_OFFERINGS_ROUTE;

  const shortcutQueues: CompactHeroShortcut[] = [
    {
      label: "Unfinalized student schedules",
      count: unfinalizedStudents.length,
      to: "/admin/students?onlyPendingWork=true",
    },
    {
      label: "Active & upcoming terms",
      count: actionableTerms.length,
      to: `${ADMIN_TERMS_ROUTE}?status=CURRENT,UPCOMING`,
    },
  ];

  const unpublishedItems: WorkActionItem[] = unpublishedOfferings
    .slice(0, 3)
    .map((o) => {
      const offeringId = o.id || (o as unknown as { _id?: string })._id || "";
      return {
        id: offeringId,
        title: `${o.course?.code ?? "Course"} — ${o.course?.name ?? ""}`,
        subtitle: o.term ? formatTerm(o.term) : "",
        badge: "Unpublished",
        badgeTone: "urgent",
        href: `${ADMIN_OFFERINGS_ROUTE}/${encodeURIComponent(offeringId)}?term=${encodeURIComponent(activeTermId)}`,
      };
    });

  const slotlessItems: WorkActionItem[] = slotlessOfferings
    .slice(0, 3)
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

  const financialItems: WorkActionItem[] = pendingFinancials
    .slice(0, 3)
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
    <div className="flex flex-1 flex-col gap-4">
      <StaffDashboardHeader
        compact
        contextNote={activeTerm ? formatTerm(activeTerm) : undefined}
      />

      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-3 lg:grid-rows-[minmax(12.5rem,0.85fr)_minmax(16.5rem,1.15fr)]">
        <CompactStaffHero
          eyebrow="Administration overview"
          headline={
            isLoading
              ? "Loading term and catalogue status…"
              : totalAttention > 0
                ? `${totalAttention} operational item${totalAttention === 1 ? "" : "s"} need configuration or review`
                : activeTerm
                  ? `${formatTerm(activeTerm)} catalogue and settlements are ready`
                  : "System operations are up to date"
          }
          summary={`${offerings.length} course offering${offerings.length === 1 ? "" : "s"} in active term · ${students.length} total students tracked`}
          pendingCount={totalAttention}
          isLoading={isLoading}
          shortcuts={shortcutQueues}
        />

        <StaffNotificationsCard variant="compact" />

        <WorkActionCard
          compact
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
          compact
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
          compact
          title="Pending Financial Settlements"
          subtitle="Extra-hours settlements in processing, deferred, or failed"
          icon={Wallet}
          items={financialItems}
          totalCount={pendingFinancials.length}
          emptyMessage="No financial settlements require attention."
          href={ADMIN_EXTRA_HOURS_FINANCIAL_RECORDS_PATH}
          isLoading={loadingFinancials}
        />
      </div>
    </div>
  );
}
