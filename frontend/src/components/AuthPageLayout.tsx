import type * as React from "react";

import { AuthBrandPanel } from "@/components/AuthBrandPanel";
import { BackLink } from "@/components/BackLink";

interface AuthPageLayoutProps {
  title: string;
  description: string;
  backHref?: string;
  onBack?: () => void;
  backLabel?: string;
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
  children,
}: AuthPageLayoutProps) {
  return (
    <div className="grid min-h-svh grid-rows-[auto_1fr] bg-background text-foreground lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] lg:grid-rows-1">
      <AuthBrandPanel />
      <main className="grid items-start justify-items-center px-5 py-10 sm:px-8 sm:py-14 lg:items-center">
        <section className="w-full max-w-sm">
          {(backHref || onBack) && (
            <div className="mb-3">
              <BackLink to={backHref} onClick={onBack}>
                {backLabel}
              </BackLink>
            </div>
          )}
          <h1 className="font-heading text-3xl font-semibold">{title}</h1>
          <p className="mt-1 mb-7 text-muted-foreground">{description}</p>
          {children}
        </section>
      </main>
    </div>
  );
}
