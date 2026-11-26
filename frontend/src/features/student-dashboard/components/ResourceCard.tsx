import type * as React from "react";

import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import type { ResourceState } from "@/hooks/useApiResource";

interface ResourceCardProps<T> {
  title: string;
  state: ResourceState<T>;
  onRetry: () => void;
  aside?: React.ReactNode;
  className?: string;
  children: (data: T) => React.ReactNode;
}

/** A dashboard card with its loading and error states; `children` draws the data. */
export function ResourceCard<T>({
  title,
  state,
  onRetry,
  aside,
  className,
  children,
}: ResourceCardProps<T>) {
  return (
    <SectionCard title={title} aside={aside} className={className}>
      {state.status === "loading" && (
        <IconLoader label={`Loading ${title.toLowerCase()}`} />
      )}
      {state.status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{state.message}</Alert>
          <Button variant="outline" size="lg" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
      {state.status === "ready" && children(state.data)}
    </SectionCard>
  );
}
