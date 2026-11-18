import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FilterX,
  Layers,
  ListFilter,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";

import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import { ListPanel } from "@/components/ListPanel";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import {
  fetchPendingWorkDashboard,
  GroupByAdvisorSection,
  GroupByRequestTypeSection,
  GroupByStudentTypeSection,
  PendingWorkTable,
  type BlockingParty,
  type PendingWorkDashboardApiResponse,
  type PendingWorkFilters,
  type StudentType,
} from "@/features/coordinator-dashboard";
import { useAuth } from "@/hooks/useAuth";
import { studentPagePath } from "@/lib/routes";
import { cn } from "@/lib/utils";

export function CoordinatorDashboardPage() {
  const { token } = useAuth();

  const [activeTab, setActiveTab] = React.useState<
    "studentTypes" | "requests" | "advisors"
  >("studentTypes");

  const [filters, setFilters] = React.useState<PendingWorkFilters>({
    page: 1,
    limit: 20,
    sortBy: "statusUpdatedAt",
    sortOrder: "desc",
  });

  const [searchInput, setSearchInput] = React.useState("");

  const [data, setData] =
    React.useState<PendingWorkDashboardApiResponse | null>(null);
  const [loadedQuery, setLoadedQuery] = React.useState<{
    token: string;
    filters: PendingWorkFilters;
  } | null>(null);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const requestVersion = React.useRef(0);
  const loading =
    isRefreshing ||
    loadedQuery?.token !== token ||
    loadedQuery?.filters !== filters;
  const [error, setError] = React.useState<string | null>(null);

  const loadDashboard = React.useCallback(() => {
    if (!token) return;
    const version = ++requestVersion.current;
    return fetchPendingWorkDashboard(token, filters)
      .then((res) => {
        if (version !== requestVersion.current) return;
        setData(res);
        setError(null);
      })
      .catch((err: unknown) => {
        if (version !== requestVersion.current) return;
        setError(
          err instanceof Error ? err.message : "Failed to load dashboard data.",
        );
      })
      .finally(() => {
        if (version === requestVersion.current) {
          setLoadedQuery({ token, filters });
          setIsRefreshing(false);
        }
      });
  }, [token, filters]);

  React.useEffect(() => {
    void loadDashboard();
    return () => {
      requestVersion.current += 1;
    };
  }, [loadDashboard]);

  // Debounce search input
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => {
        if (prev.q === searchInput.trim()) return prev;
        return {
          ...prev,
          q: searchInput.trim() || undefined,
          page: 1,
        };
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const handleClearFilters = () => {
    setSearchInput("");
    setFilters({
      page: 1,
      limit: filters.limit ?? 20,
      sortBy: "statusUpdatedAt",
      sortOrder: "desc",
    });
  };

  const hasActiveFilters = Boolean(
    filters.studentType ||
    filters.workflowStatus ||
    filters.blockingBy ||
    filters.requestType ||
    filters.advisorId ||
    filters.onlyPendingWork ||
    filters.q,
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Pending-Work Dashboard"
        description="System-derived workflow statuses, blocking steps, and requests awaiting action across all students."
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setIsRefreshing(true);
              void loadDashboard();
            }}
            className="flex items-center gap-2"
          >
            <RefreshCw className={cn("size-4", loading && "animate-spin")} />
            Refresh
          </Button>
        }
      />

      {/* System-Derived Read-Only Statuses Callout (Req 122 constraint) */}
      <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-card/60 p-4 text-xs text-muted-foreground shadow-sm">
        <CheckCircle2 className="size-4 shrink-0 text-primary mt-0.5" />
        <div>
          <strong className="text-foreground">System-Derived Statuses: </strong>
          Workflow statuses and blocking steps are system-derived from completed
          actions and cannot be manually overwritten by an Advisor. This view
          covers normal-student group swaps and advising-student draft, review,
          change-request, approval, settlement, and processing states.
        </div>
      </div>

      {error && (
        <Alert>
          <AlertCircle className="size-4" />
          <span>{error}</span>
        </Alert>
      )}

      {loading && !data && (
        <div className="flex justify-center p-12">
          <IconLoader label="Loading pending-work dashboard..." />
        </div>
      )}

      {data && (
        <>
          {/* Term Metadata Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-3 text-sm">
            <div className="flex items-center gap-2">
              <span className="font-heading font-semibold text-foreground">
                Current Term:
              </span>
              <span>
                {data.term.season} {data.term.academicYear}
              </span>
            </div>
            {data.term.advisingDeadline && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="size-3.5 text-pill-urgent-foreground" />
                <span>Advising Deadline:</span>
                <span className="font-semibold text-foreground">
                  {new Date(data.term.advisingDeadline).toLocaleDateString(
                    "en-GB",
                    {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    },
                  )}
                </span>
              </div>
            )}
          </div>

          {/* Grouping View Tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-border/80 pb-2">
            <button
              type="button"
              onClick={() => setActiveTab("studentTypes")}
              className={cn(
                "flex items-center gap-2 rounded-lg px-4 py-2 font-heading text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-ring",
                activeTab === "studentTypes"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Users className="size-4" />
              1. Student Types & Pipeline
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("requests")}
              className={cn(
                "flex items-center gap-2 rounded-lg px-4 py-2 font-heading text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-ring",
                activeTab === "requests"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <ListFilter className="size-4" />
              2. Requests Awaiting Action (
              {data.summary.byRequestType.reduce((sum, r) => sum + r.count, 0)})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("advisors")}
              className={cn(
                "flex items-center gap-2 rounded-lg px-4 py-2 font-heading text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-ring",
                activeTab === "advisors"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Layers className="size-4" />
              3. Workload by Advisor ({data.summary.byAdvisor.length})
            </button>
          </div>

          {/* Grouping Content Panels */}
          {activeTab === "studentTypes" && (
            <GroupByStudentTypeSection
              data={data.summary.byStudentType}
              activeStudentType={filters.studentType}
              activeStatus={filters.workflowStatus}
              activeBlockingBy={filters.blockingBy}
              onFilterChange={(newFilters) => {
                setFilters((prev) => ({
                  ...prev,
                  ...newFilters,
                  page: 1,
                }));
              }}
            />
          )}

          {activeTab === "requests" && (
            <GroupByRequestTypeSection
              requests={data.summary.byRequestType}
              activeRequestType={filters.requestType}
              onSelectRequestType={(reqType) => {
                setFilters((prev) => ({
                  ...prev,
                  requestType: reqType,
                  page: 1,
                }));
              }}
            />
          )}

          {activeTab === "advisors" && (
            <GroupByAdvisorSection
              advisors={data.summary.byAdvisor}
              activeAdvisorId={filters.advisorId}
              onSelectAdvisor={(advisorId) => {
                setFilters((prev) => ({
                  ...prev,
                  advisorId,
                  page: 1,
                }));
              }}
            />
          )}

          {/* Active Filter Indicators */}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-card border border-border p-3 text-xs">
              <span className="font-semibold text-muted-foreground">
                Active filters:
              </span>
              {filters.studentType && (
                <span className="rounded-full bg-pill px-2.5 py-0.5">
                  Type: <strong>{filters.studentType}</strong>
                </span>
              )}
              {filters.workflowStatus && (
                <span className="rounded-full bg-pill px-2.5 py-0.5">
                  Status: <strong>{filters.workflowStatus}</strong>
                </span>
              )}
              {filters.blockingBy && (
                <span className="rounded-full bg-pill px-2.5 py-0.5">
                  Blocked by: <strong>{filters.blockingBy}</strong>
                </span>
              )}
              {filters.requestType && (
                <span className="rounded-full bg-pill px-2.5 py-0.5">
                  Request: <strong>{filters.requestType}</strong>
                </span>
              )}
              {filters.advisorId && (
                <span className="rounded-full bg-pill px-2.5 py-0.5">
                  Advisor: <strong>{filters.advisorId}</strong>
                </span>
              )}
              {filters.onlyPendingWork && (
                <span className="rounded-full bg-pill px-2.5 py-0.5">
                  <strong>Only pending work</strong>
                </span>
              )}
              {filters.q && (
                <span className="rounded-full bg-pill px-2.5 py-0.5">
                  Search: <strong>"{filters.q}"</strong>
                </span>
              )}
              <button
                type="button"
                onClick={handleClearFilters}
                className="ml-auto flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline"
              >
                <FilterX className="size-3.5" />
                Clear all filters
              </button>
            </div>
          )}

          {/* Search & Filter Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[15rem] max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by student name, ID, or email..."
                className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-4 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={filters.studentType || ""}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    studentType: (e.target.value as StudentType) || undefined,
                    page: 1,
                  }))
                }
                className="h-10 rounded-xl border border-input bg-card px-3 text-xs outline-none"
              >
                <option value="">All Student Types</option>
                <option value="NORMAL">Normal</option>
                <option value="ADVISING">Advising</option>
              </Select>

              <Select
                value={filters.blockingBy || ""}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    blockingBy: (e.target.value as BlockingParty) || undefined,
                    page: 1,
                  }))
                }
                className="h-10 rounded-xl border border-input bg-card px-3 text-xs outline-none"
              >
                <option value="">All Blocking Parties</option>
                <option value="COORDINATOR">Blocked by Coordinator</option>
                <option value="ADVISOR">Blocked by Advisor</option>
                <option value="STUDENT">Blocked by Student</option>
                <option value="FINANCE">Blocked by Finance</option>
                <option value="NONE">No Blocker (Completed)</option>
              </Select>

              <button
                type="button"
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    onlyPendingWork: !prev.onlyPendingWork,
                    page: 1,
                  }))
                }
                className={cn(
                  "h-10 rounded-xl border px-3 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-ring",
                  filters.onlyPendingWork
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                Only Pending Work
              </button>
            </div>
          </div>

          {/* Student Worklist Table */}
          <ListPanel
            title="Student Pending-Work Worklist"
            description={`Showing ${data.items.length} of ${data.meta.total} students`}
            isBusy={loading}
            footer={
              <Pagination
                meta={data.meta}
                onPageChange={(page) =>
                  setFilters((prev) => ({ ...prev, page }))
                }
                onPageSizeChange={(limit) =>
                  setFilters((prev) => ({ ...prev, limit, page: 1 }))
                }
              />
            }
          >
            <PendingWorkTable
              students={data.items}
              search={filters.q || ""}
              getStudentHref={(studentId) =>
                studentPagePath("COORDINATOR", studentId)
              }
            />
          </ListPanel>
        </>
      )}
    </div>
  );
}
