import * as React from "react";
import { useSearchParams } from "react-router";

import { Alert } from "@/components/Alert";
import { Pagination } from "@/components/Pagination";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import {
  SCOPE_STYLES,
  ScopeTabs,
  StudentList,
  StudentSearch,
  formatTerm,
  useAdvisingStudents,
  type AdvisingScope,
} from "@/features/advising-students";
import { studentAcademicHistoryPath } from "@/lib/routes";
import { cn } from "@/lib/utils";

const PANEL_ID = "advising-students";

const DESCRIPTIONS: Record<AdvisingScope, string> = {
  mine: "Students you advise.",
  others: "Students with another advisor, and students without one yet.",
};

const EMPTY_MESSAGES: Record<AdvisingScope, string> = {
  mine: "You have no advising students assigned yet.",
  others: "There are no other advising students.",
};

const OTHER_SCOPE: Record<AdvisingScope, AdvisingScope> = {
  mine: "others",
  others: "mine",
};

interface ListUpdate {
  scope?: AdvisingScope;
  page?: number;
  search?: string;
}

/**
 * View, page and search live in the URL (?view=others&page=2&q=ali), so
 * refresh and the back button keep them. Changing the view or the search
 * goes back to page 1.
 */
function useListParams() {
  const [params, setParams] = useSearchParams();
  const scope: AdvisingScope =
    params.get("view") === "others" ? "others" : "mine";
  const parsedPage = Number(params.get("page"));
  const page = Number.isInteger(parsedPage) && parsedPage > 1 ? parsedPage : 1;
  const search = (params.get("q") ?? "").trim();

  const update = React.useCallback(
    (next: ListUpdate, { replace = false } = {}) => {
      setParams(
        (current) => {
          const nextScope =
            next.scope ??
            (current.get("view") === "others" ? "others" : "mine");
          const nextSearch = next.search ?? (current.get("q") ?? "").trim();
          const result = new URLSearchParams();
          if (nextScope !== "mine") result.set("view", nextScope);
          if (nextSearch) result.set("q", nextSearch);
          if (next.page && next.page > 1) result.set("page", String(next.page));
          return result;
        },
        { replace },
      );
    },
    [setParams],
  );

  return { scope, page, search, update };
}

function pluralize(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "es"}`;
}

export function AdvisingStudentsPage() {
  const { scope, page, search, update } = useListParams();
  const { status, students, meta, errorMessage, retry } = useAdvisingStudents(
    scope,
    page,
    search,
  );
  const panelRef = React.useRef<HTMLElement>(null);
  const style = SCOPE_STYLES[scope];
  const otherScope = OTHER_SCOPE[scope];
  const isSearching = search.length > 0;

  const handleSearch = React.useCallback(
    // Typing replaces the history entry, so Back doesn't step through every keystroke.
    (value: string) => update({ search: value, page: 1 }, { replace: true }),
    [update],
  );

  const goToPage = (nextPage: number) => {
    update({ page: nextPage });
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    panelRef.current?.scrollIntoView({
      block: "start",
      behavior: reduceMotion ? "auto" : "smooth",
    });
  };

  const otherMatches = meta?.counts[otherScope] ?? 0;

  return (
    <div className="flex max-w-6xl flex-col gap-5">
      <div>
        <h2 className="font-heading text-2xl font-semibold">
          Advising students
        </h2>
        <p className="text-sm text-muted-foreground">
          {meta?.term
            ? `All advising students for ${formatTerm(meta.term)}.`
            : meta
              ? "No term is in progress, so no schedules are shown yet."
              : "All advising students for the current term."}
        </p>
      </div>

      <StudentSearch value={search} onSearch={handleSearch} />

      <ScopeTabs
        scope={scope}
        counts={meta?.counts ?? null}
        onChange={(nextScope) => update({ scope: nextScope, page: 1 })}
        idPrefix={PANEL_ID}
      />

      <section
        ref={panelRef}
        id={`${PANEL_ID}-panel`}
        role="tabpanel"
        aria-labelledby={`${PANEL_ID}-tab-${scope}`}
        aria-busy={status === "loading" || status === "refreshing"}
        className="scroll-mt-4 overflow-hidden rounded-2xl border border-border bg-card text-card-foreground"
      >
        {/* The bar repeats the active tab's colour, so the list visibly belongs to it. */}
        <div aria-hidden="true" className={cn("h-1.5", style.bar)} />

        <header className="px-5 pt-4 pb-3">
          <h3 className="font-heading text-xl font-semibold">{style.label}</h3>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {isSearching && meta
              ? `${pluralize(meta.total, "match")} for “${search}” in ${style.label.toLowerCase()}.`
              : DESCRIPTIONS[scope]}
          </p>
        </header>

        {status === "loading" && (
          <div className="grid min-h-60 place-items-center">
            <Spinner
              className="size-6 text-muted-foreground"
              label="Loading advising students"
            />
          </div>
        )}

        {status === "error" && (
          <div className="flex flex-col items-start gap-3 px-5 pb-5">
            <Alert>{errorMessage}</Alert>
            <Button variant="outline" size="lg" onClick={retry}>
              Try again
            </Button>
          </div>
        )}

        {(status === "ready" || status === "refreshing") && meta && (
          <>
            {students.length === 0 ? (
              <div className="flex flex-col items-start gap-3 px-5 pb-6">
                <p className="text-base text-muted-foreground">
                  {isSearching
                    ? `No ${style.label.toLowerCase()} match “${search}”.`
                    : EMPTY_MESSAGES[scope]}
                </p>
                {isSearching && (
                  <div className="flex flex-wrap gap-2">
                    {otherMatches > 0 && (
                      <Button
                        size="lg"
                        onClick={() => update({ scope: otherScope, page: 1 })}
                      >
                        Show {pluralize(otherMatches, "match")} in{" "}
                        {SCOPE_STYLES[otherScope].label.toLowerCase()}
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="lg"
                      onClick={() => handleSearch("")}
                    >
                      Clear search
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div
                className={cn(
                  "transition-opacity motion-reduce:transition-none",
                  status === "refreshing" && "opacity-50",
                )}
              >
                <StudentList
                  students={students}
                  caption={style.label}
                  search={search}
                  getHistoryHref={(id) =>
                    studentAcademicHistoryPath("ADVISOR", id)
                  }
                  getScheduleHref={(id) => `/advisor/students/${id}/schedule`}
                />
              </div>
            )}

            <footer className="border-t border-border px-5 py-3">
              <Pagination meta={meta} onPageChange={goToPage} />
            </footer>
          </>
        )}
      </section>
    </div>
  );
}
