import * as React from "react";

import { ListEmptyState } from "@/components/ListEmptyState";
import { ResourceContent } from "@/components/ResourceContent";
import { SectionCard } from "@/components/SectionCard";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchCourseOptions, fetchPartners, fetchProfile } from "../api";
import { plural } from "../labels";
import type { PartnerMatch } from "../types";
import { MatchCard } from "./MatchCard";
import { PartnerLists } from "./PartnerLists";
import { PartnerRequestDialog } from "./PartnerRequestDialog";
import { PartnerSettingsCard } from "./PartnerSettingsCard";

/** One-to-one study partners: settings, suggested matches, requests and partners. */
export function PartnersView() {
  const partners = useApiResource(fetchPartners);
  const profile = useApiResource(fetchProfile);
  const courses = useApiResource(fetchCourseOptions);
  const [asking, setAsking] = React.useState<PartnerMatch | null>(null);

  const handleSaved = () => {
    profile.refresh();
    partners.refresh();
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex min-w-0 flex-col gap-6">
        <ResourceContent state={partners.state} onRetry={partners.reload} loadingLabel="Loading study partners">
          {(overview) => (
            <>
              <PartnerLists overview={overview} onChange={partners.refresh} />
              <SectionCard
                title="Suggested partners"
                aside={
                  overview.matches.length > 0 && (
                    <span className="text-sm text-muted-foreground">
                      {plural(overview.matches.length, "match", "matches")}
                    </span>
                  )
                }
              >
                {overview.matches.length === 0 ? (
                  <ListEmptyState
                    className="m-0"
                    message={
                      overview.seeking.length
                        ? "Nobody who explains what you need is looking for a partner right now. Check back later, or join a session."
                        : "Choose the courses you'd like help with in your study profile, and students who can explain them show up here."
                    }
                  />
                ) : (
                  <ul className="grid gap-4 2xl:grid-cols-2">
                    {overview.matches.map((match) => (
                      <MatchCard
                        key={match.student.id}
                        match={match}
                        canAsk={overview.strengths.length > 0}
                        onAsk={() => setAsking(match)}
                      />
                    ))}
                  </ul>
                )}
                {overview.matches.length > 0 && overview.strengths.length === 0 && (
                  <p className="mt-4 text-sm text-muted-foreground">
                    A partnership is two-way: tutor a course you passed first, so you have one to explain.
                  </p>
                )}
              </SectionCard>
              {asking && (
                <PartnerRequestDialog
                  open
                  onOpenChange={(open) => !open && setAsking(null)}
                  match={asking}
                  strengths={overview.strengths}
                  onSent={partners.refresh}
                />
              )}
            </>
          )}
        </ResourceContent>
      </div>
      <div className="flex flex-col gap-6">
        <ResourceContent state={profile.state} onRetry={profile.reload} loadingLabel="Loading your profile">
          {(data) => (
            <PartnerSettingsCard
              profile={data}
              seekable={courses.state.status === "ready" ? courses.state.data.seekable : []}
              strengths={partners.state.status === "ready" ? partners.state.data.strengths : []}
              onSaved={handleSaved}
            />
          )}
        </ResourceContent>
      </div>
    </div>
  );
}
