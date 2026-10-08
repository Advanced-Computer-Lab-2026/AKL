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
  formatTerm,
  useAdvisingStudents,
  type AdvisingScope,
} from "@/features/advising-students";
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

/** Reads the view and page from the URL, so refresh and the back button keep them. */
function useListParams() {
  const [params, setParams] = useSearchParams();
  const scope: AdvisingScope =
    params.get("view") === "others" ? "others" : "mine";
  const parsedPage = Number(params.get("page"));
  const page = Number.isInteger(parsedPage) && parsedPage > 1 ? parsedPage : 1;

  const update = (next: { scope?: AdvisingScope; page?: number }) => {
    const nextScope = next.scope ?? scope;
    const nextPage = next.page ?? 1;
    const search: Record<string, string> = {};
    if (nextScope !== "mine") search.view = nextScope;
    if (nextPage > 1) search.page = String(nextPage);
    setParams(search);
  };

  return { scope, page, update };
}

export function AdvisingStudentsPage() {
  const { scope, page, update } = useListParams();
  const { status, students, meta, errorMessage, retry } = useAdvisingStudents(
    scope,
    page,
  );
  const panelRef = React.useRef<HTMLElement>(null);
  const style = SCOPE_STYLES[scope];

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
          <p className="text-sm text-muted-foreground">{DESCRIPTIONS[scope]}</p>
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
              <p className="px-5 pb-6 text-base text-muted-foreground">
                {EMPTY_MESSAGES[scope]}
              </p>
            ) : (
              <div
                className={cn(
                  "transition-opacity motion-reduce:transition-none",
                  status === "refreshing" && "opacity-50",
                )}
              >
                <StudentList students={students} caption={style.label} />
              </div>
            )}

            <footer className="border-t border-border px-5 py-3">
              <Pagination
                page={meta.page}
                totalPages={meta.totalPages}
                total={meta.total}
                limit={meta.limit}
                itemLabel="students"
                onPageChange={goToPage}
                disabled={status === "refreshing"}
              />
            </footer>
          </>
        )}
      </section>
    </div>
  );
}
