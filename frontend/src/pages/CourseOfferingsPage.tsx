import { BookOpen } from "lucide-react";
import { formatTerm } from "@/lib/terms";
import { CopyOfferingsForm } from "@/features/course-offerings/components/CopyOfferingsForm";
import * as React from "react";
import { Link, useSearchParams } from "react-router";

import { toast } from "sonner";

import { IconLoader } from "@/components/IconLoader";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Select } from "@/components/ui/select";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { Button } from "@/components/ui/button";
import { fetchTerms } from "@/features/academic-terms/api";
import type { AcademicTerm } from "@/features/academic-terms/types";
import {
  deleteCourseOffering,
  fetchCourseOfferings,
  CourseOfferingList,
  OfferingDetailsDialog,
  type CourseOffering,
} from "@/features/course-offerings";
import { useAuth } from "@/hooks/useAuth";
import { useClientPagination } from "@/hooks/useClientPagination";
import { ADMIN_OFFERINGS_ROUTE } from "@/lib/navigation";

export function CourseOfferingsPage() {
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTermQuery = searchParams.get("term") || "";

  const [offeringsRevision, setOfferingsRevision] = React.useState(0);
  const [terms, setTerms] = React.useState<AcademicTerm[]>([]);
  const [selectedTermId, setSelectedTermId] =
    React.useState<string>(currentTermQuery);
  const [offerings, setOfferings] = React.useState<CourseOffering[]>([]);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [loadingTerms, setLoadingTerms] = React.useState(true);
  const [loadingOfferings, setLoadingOfferings] = React.useState(true);
  const [pendingDelete, setPendingDelete] =
    React.useState<CourseOffering | null>(null);
  const [viewingOffering, setViewingOffering] =
    React.useState<CourseOffering | null>(null);

  // 1. Fetch available academic terms
  React.useEffect(() => {
    if (!token) return;
    let isCancelled = false;

    fetchTerms(token)
      .then((data) => {
        if (isCancelled) return;
        setTerms(data);
        if (data.length > 0) {
          const found = data.find((t) => t.id === currentTermQuery);
          const current = data.find((t) => t.status === "CURRENT");
          const initialId = found?.id ?? current?.id ?? data[0].id;
          setSelectedTermId(initialId);
          if (initialId !== currentTermQuery) {
            setSearchParams({ term: initialId }, { replace: true });
          }
        }
      })
      .finally(() => {
        if (!isCancelled) setLoadingTerms(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [token, currentTermQuery, setSearchParams]);

  // 2. Fetch offerings whenever selectedTermId changes
  React.useEffect(() => {
    if (!token || !selectedTermId) return;
    let isCancelled = false;

    fetchCourseOfferings(token, selectedTermId)
      .then((data) => {
        if (!isCancelled) {
          setOfferings(data);
          setLoadingOfferings(false);
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setOfferings([]);
          setLoadingOfferings(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [token, selectedTermId, offeringsRevision]);

  const handleDelete = async () => {
    if (!token || !pendingDelete) return;
    const id =
      pendingDelete.id ||
      (pendingDelete as unknown as Record<string, string>)._id;
    try {
      await deleteCourseOffering(token, id);
      setOfferings((prev) =>
        prev.filter(
          (o) => (o.id || (o as unknown as Record<string, string>)._id) !== id,
        ),
      );
      toast.success("Course offering deleted.");
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't delete the offering.",
      );
    } finally {
      setPendingDelete(null);
    }
  };

  const handleTermChange = (newTermId: string) => {
    setSelectedTermId(newTermId);
    setLoadingOfferings(true);
    setSearchParams({ term: newTermId });
    setSearchQuery("");
  };

  // Filter offerings by search query (course code or course name)
  const filteredOfferings = React.useMemo(() => {
    if (!searchQuery.trim()) return offerings;
    const q = searchQuery.toLowerCase().trim();
    return offerings.filter(
      (o) =>
        o.course.code.toLowerCase().includes(q) ||
        o.course.name.toLowerCase().includes(q),
    );
  }, [offerings, searchQuery]);

  const { pageItems, meta, setPage, setPageSize, resetPage } =
    useClientPagination(filteredOfferings);

  const selectedTerm = terms.find((t) => t.id === selectedTermId);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Course Offerings"
        description="Term offerings linking catalogue courses to schedules, timetables, and available slots."
        action={
          <Button
            nativeButton={false}
            render={
              <Link
                to={
                  selectedTermId
                    ? `${ADMIN_OFFERINGS_ROUTE}/new?term=${selectedTermId}`
                    : `${ADMIN_OFFERINGS_ROUTE}/new`
                }
              />
            }
          >
            New Offering
          </Button>
        }
      />

      {/* Search and Term Filter Bar */}
      <SearchFilterBar
        searchValue={searchQuery}
        onSearch={(q) => {
          setSearchQuery(q);
          resetPage();
        }}
        searchLabel="Filter offerings by code or title"
        placeholder="Filter courses by code or title..."
        actions={
          <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 h-14">
            <label
              htmlFor="term-selector"
              className="text-sm font-semibold text-muted-foreground whitespace-nowrap"
            >
              Academic Term:
            </label>
            <Select
              id="term-selector"
              value={selectedTermId}
              onChange={(e) => handleTermChange(e.target.value)}
              disabled={loadingTerms}
              className="h-10 w-auto rounded-lg border border-border bg-background px-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {formatTerm(t)}
                </option>
              ))}
            </Select>
            {selectedTerm && (
              <span className="text-xs text-muted-foreground hidden md:inline">
                ({selectedTerm.status})
              </span>
            )}
          </div>
        }
      />

      <CopyOfferingsForm
        key={selectedTermId}
        terms={terms}
        targetTermId={selectedTermId}
        onCopied={() => setOfferingsRevision((n) => n + 1)}
      />

      {/* Main List Panel */}
      <ListPanel
        title="Term Course Offerings"
        isTitleVisible={false}
        isBusy={loadingOfferings}
        className={
          !loadingOfferings && filteredOfferings.length === 0
            ? "flex-1"
            : undefined
        }
        description={
          searchQuery
            ? `${filteredOfferings.length} of ${offerings.length} offerings match`
            : `${offerings.length} ${offerings.length === 1 ? "course offering" : "course offerings"}`
        }
        footer={
          filteredOfferings.length > 0 ? (
            <Pagination
              meta={meta}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          ) : undefined
        }
      >
        {loadingOfferings ? (
          <IconLoader label="Loading course offerings" />
        ) : filteredOfferings.length === 0 ? (
          <ListEmptyState
            size="page"
            icon={BookOpen}
            message={
              searchQuery
                ? `No offerings matched "${searchQuery}". Try clearing your search.`
                : "Create a new offering to schedule courses and assign timetable slots."
            }
          />
        ) : (
          <CourseOfferingList
            offerings={pageItems}
            search={searchQuery}
            onView={(offering) => setViewingOffering(offering)}
            onDelete={setPendingDelete}
            getEditHref={(id) =>
              `${ADMIN_OFFERINGS_ROUTE}/${id}?term=${selectedTermId}`
            }
          />
        )}
      </ListPanel>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete course offering?"
        description={`The offering for ${pendingDelete?.course.code ?? "this course"} will be deleted. This can't be undone.`}
        confirmLabel="Delete offering"
        confirmVariant="destructive"
        onConfirm={() => void handleDelete()}
      />

      {/* Modal Dialog for Viewing Offering Details and Slots (Req 23) */}
      <OfferingDetailsDialog
        offering={viewingOffering}
        onClose={() => setViewingOffering(null)}
        editHref={(id) =>
          `${ADMIN_OFFERINGS_ROUTE}/${id}?term=${selectedTermId}`
        }
      />
    </div>
  );
}
