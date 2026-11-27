import type * as React from "react";

import { ProfilePreferencesCard } from "./ProfilePreferencesCard";

interface ProfileLayoutProps {
  description: string;
  identity: React.ReactNode;
  /** The detail cards under the identity card, side by side. */
  children: React.ReactNode;
}

/** The profile page every role shares: identity, detail cards and preferences. */
export function ProfileLayout({
  description,
  identity,
  children,
}: ProfileLayoutProps) {
  return (
    <div className="flex flex-1 flex-col gap-5">
      <header>
        <h1 className="font-heading text-3xl font-semibold">Profile</h1>
        <p className="text-base text-muted-foreground">{description}</p>
      </header>
      <div className="grid flex-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid flex-1 gap-5 md:grid-cols-2 md:grid-rows-[minmax(9.5rem,0.4fr)_1fr]">
          {identity}
          {children}
        </div>
        <ProfilePreferencesCard />
      </div>
    </div>
  );
}
