import { useParams } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { ResourceContent } from "@/components/ResourceContent";
import { fetchTerm, TermForm } from "@/features/academic-terms";
import { useApiResource } from "@/hooks/useApiResource";
import { ADMIN_TERMS_ROUTE } from "@/lib/navigation";

function EditTerm({ termId }: { termId: string }) {
  const { state, reload } = useApiResource(fetchTerm, termId);

  return (
    <ResourceContent state={state} onRetry={reload} loadingLabel="Loading term">
      {(term) => <TermForm term={term} doneHref={ADMIN_TERMS_ROUTE} />}
    </ResourceContent>
  );
}

export function AcademicTermEditorPage() {
  const { termId } = useParams();

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title={termId ? "Edit Term" : "New Term"}
        backHref={ADMIN_TERMS_ROUTE}
        backLabel="Back to academic terms"
        description={
          termId
            ? "Manage the academic calendar and student request deadlines."
            : "Set the term's dates and the advising and swap deadlines."
        }
      />
      {termId ? (
        <EditTerm termId={termId} />
      ) : (
        <TermForm doneHref={ADMIN_TERMS_ROUTE} />
      )}
    </div>
  );
}
