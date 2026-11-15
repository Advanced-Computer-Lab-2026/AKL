import type * as React from "react";

import { Logo } from "@/components/Logo";

interface AuthPageLayoutProps {
  title: string;
  description: string;
  children: React.ReactNode;
  background?: React.ReactNode;
}

/** Centered card used by the login and forgot-password pages. */
export function AuthPageLayout({
  title,
  description,
  children,
  background,
}: AuthPageLayoutProps) {
  return (
    <main className="relative isolate grid min-h-svh place-items-center overflow-hidden bg-background px-4 py-10 text-foreground">
      {background && (
        <div
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
          aria-hidden="true"
        >
          {background}
        </div>
      )}
      <div className="relative z-10 w-full max-w-md">
        <Logo className="mx-auto mb-8 h-14" />
        <section className="rounded-2xl border border-border/80 bg-card/85 p-6 text-card-foreground shadow-2xl backdrop-blur-md sm:p-8">
          <h1 className="font-heading text-2xl font-semibold">{title}</h1>
          <p className="mt-1 mb-6 text-sm text-muted-foreground">
            {description}
          </p>
          {children}
        </section>
      </div>
    </main>
  );
}
