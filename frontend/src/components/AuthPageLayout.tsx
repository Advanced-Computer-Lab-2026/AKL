import type * as React from "react";

import { Logo } from "@/components/Logo";

interface AuthPageLayoutProps {
  title: string;
  description: string;
  children: React.ReactNode;
}

/** Centered card used by the login and forgot-password pages. */
export function AuthPageLayout({
  title,
  description,
  children,
}: AuthPageLayoutProps) {
  return (
    <main className="grid min-h-svh place-items-center bg-background px-4 py-10 text-foreground">
      <div className="w-full max-w-md">
        <Logo className="mb-8 block text-center text-4xl" />
        <section className="rounded-2xl border border-border bg-card p-6 text-card-foreground sm:p-8">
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
