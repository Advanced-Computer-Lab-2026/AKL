import type * as React from "react";

import { AuthBrandPanel } from "@/components/AuthBrandPanel";
import { BackLink } from "@/components/BackLink";
import { cn } from "@/lib/utils";

interface AuthPageLayoutProps {
  title: string;
  description: string;
  backHref?: string;
  onBack?: () => void;
  backLabel?: string;
  /** Optional bottom-edge graphic (e.g. Khana mascot on the Sign in page). */
  bottomSlot?: React.ReactNode;
  children?: React.ReactNode;
}

/**
 * The login and forgot-password pages: the brand panel beside the form on
 * laptops, and as a short band above it on phones.
 */
export function AuthPageLayout({
  title,
  description,
  backHref,
  onBack,
  backLabel,
  bottomSlot,
  children,
}: AuthPageLayoutProps) {
  return (
    <div className="grid min-h-svh grid-rows-[auto_1fr] bg-background text-foreground lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] lg:grid-rows-1">
      <AuthBrandPanel />
      <main
        className={cn(
          "px-5 sm:px-8",
          bottomSlot
            ? "flex flex-col items-center justify-between pt-8 pb-0 sm:pt-10 lg:pt-12"
            : "grid items-start justify-items-center py-10 sm:py-14 lg:items-center",
        )}
      >
        <section
          className={cn("w-full max-w-sm", bottomSlot && "my-auto pb-4")}
        >
          {(backHref || onBack) && (
            <div className="mb-3">
              <BackLink to={backHref} onClick={onBack}>
                {backLabel}
              </BackLink>
            </div>
          )}
          <h1 className="font-heading text-3xl font-semibold">{title}</h1>
          <p
            className={cn(
              "mt-1 text-muted-foreground",
              bottomSlot ? "mb-5" : "mb-7",
            )}
          >
            {description}
          </p>
          {children}
        </section>

        {bottomSlot && (
          <div className="flex w-full shrink-0 justify-center overflow-hidden">
            {bottomSlot}
          </div>
        )}
      </main>
    </div>
  );
}
