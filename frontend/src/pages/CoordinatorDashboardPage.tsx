import * as React from "react";
import { useNavigate } from "react-router";
import {
  AlertCircle,
  Clock,
  FilterX,
  Layers,
  ListFilter,
  RefreshCw,
  Users,
  X,
} from "lucide-react";

import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import { Button } from "@/components/ui/button";
import {
  fetchPendingWorkDashboard,
  GroupByAdvisorSection,
  GroupByRequestTypeSection,
  GroupByStudentTypeSection,
  PendingWorkSummaryCard,
  REQUEST_TYPE_LABELS,
  type BlockingParty,
  type PendingRequestType,
  type PendingWorkDashboardApiResponse,
  type PendingWorkFilters,
  type StudentType,
} from "@/features/coordinator-dashboard";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

export function CoordinatorDashboardPage() {
  const { token } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = React.useState<
    "studentTypes" | "requests" | "advisors"
  >("studentTypes");

  const [filters, setFilters] = React.useState<PendingWorkFilters>({
    page: 1,
    limit: 20,
    sortBy: "statusUpdatedAt",
    sortOrder: "desc",
    onlyPendingWork: true,
  });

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

  const handleClearFilters = () => {
    setFilters({
      page: 1,
      limit: filters.limit ?? 20,
      sortBy: "statusUpdatedAt",
      sortOrder: "desc",
      onlyPendingWork: true,
    });
  };

  const handleNavigateToStudents = () => {
    const params = new URLSearchParams();
    params.set("onlyPendingWork", "true");

    if (filters.studentType && filters.studentType.length > 0) {
      params.set("studentType", filters.studentType.join(","));
    }
    if (filters.workflowStatus && filters.workflowStatus.length > 0) {
      params.set("workflowStatus", filters.workflowStatus.join(","));
    }
    if (filters.blockingBy && filters.blockingBy.length > 0) {
      params.set("blockingStep", filters.blockingBy.join(","));
    }
    if (filters.advisorId && filters.advisorId.length > 0) {
      params.set("assignedAdvisor", filters.advisorId.join(","));
    }

    const qs = params.toString();
    navigate(`/coordinator/students${qs ? `?${qs}` : ""}`);
  };

  const removeFilterItem = (
    key:
      | "studentType"
      | "workflowStatus"
      | "blockingBy"
      | "requestType"
      | "advisorId",
    item: string,
  ) => {
    setFilters((prev) => {
      const current = prev[key] as string[] | undefined;
      if (!current) return prev;
      const next = current.filter((x) => x !== item);
      return {
        ...prev,
        [key]: next.length > 0 ? next : undefined,
        page: 1,
      };
    });
  };

  const handleToggleRequestType = (reqType: PendingRequestType) => {
    setFilters((prev) => {
      const current = prev.requestType ?? [];
      const next = current.includes(reqType)
        ? current.filter((t) => t !== reqType)
        : [...current, reqType];
      return {
        ...prev,
        requestType: next.length > 0 ? next : undefined,
        page: 1,
      };
    });
  };

  const handleToggleAdvisor = (advisorId: string) => {
    setFilters((prev) => {
      const current = prev.advisorId ?? [];
      const next = current.includes(advisorId)
        ? current.filter((id) => id !== advisorId)
        : [...current, advisorId];
      return {
        ...prev,
        advisorId: next.length > 0 ? next : undefined,
        page: 1,
      };
    });
  };

  const hasActiveFilters = Boolean(
    (filters.studentType && filters.studentType.length > 0) ||
      (filters.workflowStatus && filters.workflowStatus.length > 0) ||
      (filters.blockingBy && filters.blockingBy.length > 0) ||
      (filters.requestType && filters.requestType.length > 0) ||
    filters.advisorId && filters.advisorId.length > 0,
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
            <div className="flex items-center gap-4">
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
              <Button
                variant="outline"
                size="sm"
                onClick={loadDashboard}
                className="flex items-center gap-2"
              >
                <RefreshCw
                  className={cn("size-4", loading && "animate-spin")}
                />
                Refresh
              </Button>
            </div>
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
              {(data.summary?.byRequestType ?? []).reduce(
                (sum, r) => sum + r.count,
                0,
              )}
              )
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
              3. Workload by Advisor ({data.summary?.byAdvisor?.length ?? 0})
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
              requests={data.summary?.byRequestType ?? []}
              activeRequestType={filters.requestType}
              onSelectRequestType={handleToggleRequestType}
            />
          )}

          {activeTab === "advisors" && (
            <GroupByAdvisorSection
              advisors={data.summary?.byAdvisor ?? []}
              activeAdvisorId={filters.advisorId}
              onSelectAdvisor={handleToggleAdvisor}
            />
          )}

          {/* Active Filter Indicators */}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-card border border-border p-3 text-xs">
              <span className="font-semibold text-muted-foreground">
                Active filters:
              </span>
              {filters.studentType?.map((type) => (
                <span
                  key={type}
                  className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5"
                >
                  Type: <strong>{type}</strong>
                  <button
                    type="button"
                    onClick={() => removeFilterItem("studentType", type)}
                    className="hover:text-destructive"
                    aria-label={`Remove student type ${type}`}
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              {filters.workflowStatus?.map((status) => (
                <span
                  key={status}
                  className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5"
                >
                  Status: <strong>{status}</strong>
                  <button
                    type="button"
                    onClick={() => removeFilterItem("workflowStatus", status)}
                    className="hover:text-destructive"
                    aria-label={`Remove status ${status}`}
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              {filters.blockingBy?.map((by) => (
                <span
                  key={by}
                  className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5"
                >
                  Blocked by: <strong>{by}</strong>
                  <button
                    type="button"
                    onClick={() => removeFilterItem("blockingBy", by)}
                    className="hover:text-destructive"
                    aria-label={`Remove blocker ${by}`}
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              {filters.requestType?.map((type) => (
                <span
                  key={type}
                  className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5"
                >
                  Request: <strong>{REQUEST_TYPE_LABELS[type] || type}</strong>
                  <button
                    type="button"
                    onClick={() => removeFilterItem("requestType", type)}
                    className="hover:text-destructive"
                    aria-label={`Remove request type ${type}`}
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              {filters.advisorId?.map((id) => {
                const adv = data.summary?.byAdvisor?.find(
                  (a) => a.advisorId === id,
                );
                return (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1 rounded-full bg-pill px-2.5 py-0.5"
                  >
                    Advisor: <strong>{adv?.fullName || id}</strong>
                    <button
                      type="button"
                      onClick={() => removeFilterItem("advisorId", id)}
                      className="hover:text-destructive"
                      aria-label={`Remove advisor ${adv?.fullName || id}`}
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                );
              })}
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

          {/* Student Pending-Work Summary Card */}
          <PendingWorkSummaryCard
            summary={data.summary}
            items={data.items}
            totalCount={data.meta?.total ?? 0}
            filters={filters}
            onNavigate={handleNavigateToStudents}
          />
        </>
      )}
    </div>
  );
}
