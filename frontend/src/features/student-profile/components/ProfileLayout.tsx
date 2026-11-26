import type * as React from "react";

import { ProfilePreferencesCard } from "./ProfilePreferencesCard";

interface ProfileLayoutProps {
  description: string;
  identity: React.ReactNode;
  /** The detail cards under the identity card, side by side. */
  children: React.ReactNode;
  isStudent?: boolean;
}

/** The profile page every role shares: identity, detail cards and preferences. */
export function ProfileLayout({
  description,
  identity,
  children,
  isStudent = false,
}: ProfileLayoutProps) {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-heading text-3xl font-semibold">Profile</h1>
        <p className="text-base text-muted-foreground">{description}</p>
      </header>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-6">
          {identity}
          <div className="grid flex-1 gap-6 md:grid-cols-2">{children}</div>
        </div>
        <ProfilePreferencesCard isStudent={isStudent} />
      </div>
    </div>
  );
}
