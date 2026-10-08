import { Link } from "react-router";

import { Alert } from "@/components/Alert";
import { PageHeader } from "@/components/PageHeader";
import { ResourceContent } from "@/components/ResourceContent";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { fetchTerms, TermTable } from "@/features/academic-terms";
import { useApiResource } from "@/hooks/useApiResource";
import { ADMIN_TERMS_ROUTE } from "@/lib/navigation";

export function AcademicTermsPage() {
  const { state, reload } = useApiResource(fetchTerms);

  return (
    <div className="flex max-w-[min(100%,1400px)] flex-col gap-6">
      <PageHeader
        title="Academic terms"
        description="Each term's dates and the deadlines that block advising and schedule swaps."
        action={
          <Button render={<Link to={`${ADMIN_TERMS_ROUTE}/new`} />}>
            New term
          </Button>
        }
      />

      <ResourceContent
        state={state}
        onRetry={reload}
        loadingLabel="Loading terms"
      >
        {(terms) =>
          terms.length > 0 ? (
            <SectionCard title="All terms">
              <TermTable
                terms={terms}
                getEditHref={(id) => `${ADMIN_TERMS_ROUTE}/${id}`}
              />
            </SectionCard>
          ) : (
            <Alert variant="info">
              No academic terms yet. Create the first one.
            </Alert>
          )
        }
      </ResourceContent>
    </div>
  );
}
