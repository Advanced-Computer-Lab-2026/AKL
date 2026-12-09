import { GraduationCap } from "lucide-react";

import { ListEmptyState } from "@/components/ListEmptyState";
import { SectionCard } from "@/components/SectionCard";
import { StatusPill } from "@/components/StatusPill";

import { plural, studentLine } from "../labels";
import type { TutorDetail } from "../types";
import { CourseChip } from "./CourseChip";
import { PeerAvatar } from "./PeerAvatar";
import { RatingBreakdown } from "./RatingBreakdown";
import { ReviewList } from "./ReviewList";
import { SessionAction } from "./SessionAction";
import { SessionCard } from "./SessionCard";
import { SessionList } from "./SessionList";

interface TutorDetailViewProps {
  tutor: TutorDetail;
  onChange: () => void;
}

/** A tutor's page: who they are, what they help with, how they're rated and when they teach next. */
export function TutorDetailView({ tutor, onChange }: TutorDetailViewProps) {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex min-w-0 flex-col gap-6">
        <SectionCard>
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-4">
              <PeerAvatar fullName={tutor.tutor.fullName} size="lg" />
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{studentLine(tutor.tutor)}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <CourseChip course={tutor.course} withName />
                  {tutor.grade && (
                    <span className="inline-flex items-center gap-1 text-sm font-semibold">
                      <GraduationCap aria-hidden="true" className="size-4" />
                      Got {tutor.grade}
                    </span>
                  )}
                  {tutor.status === "PAUSED" && <StatusPill tone="muted">Not taking students</StatusPill>}
                  {tutor.isMine && <StatusPill tone="active">You</StatusPill>}
                </div>
              </div>
            </div>
            <p className="text-base whitespace-pre-line text-pretty">{tutor.description}</p>
            <dl className="grid grid-cols-3 gap-3 border-t border-border pt-4 text-center">
              <div>
                <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Rank</dt>
                <dd className="font-heading text-2xl font-semibold tabular-nums">
                  {tutor.courseRank ? `#${tutor.courseRank.rank}` : "–"}
                </dd>
                {tutor.courseRank && (
                  <dd className="text-xs text-muted-foreground">
                    of {plural(tutor.courseRank.of, "tutor")}
                  </dd>
                )}
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Held</dt>
                <dd className="font-heading text-2xl font-semibold tabular-nums">{tutor.sessionsHeld}</dd>
                <dd className="text-xs text-muted-foreground">sessions</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Coming up</dt>
                <dd className="font-heading text-2xl font-semibold tabular-nums">{tutor.upcomingSessions}</dd>
                <dd className="text-xs text-muted-foreground">sessions</dd>
              </div>
            </dl>
          </div>
        </SectionCard>

        <SectionCard title="Upcoming sessions">
          <SessionList
            sessions={tutor.sessions}
            empty={`${tutor.tutor.fullName.split(" ")[0]} hasn't planned a session yet. Check back soon.`}
          >
            {(session) => (
              <SessionCard
                key={session.id}
                session={session}
                hideTutor
                action={<SessionAction session={session} onChange={onChange} />}
              />
            )}
          </SessionList>
        </SectionCard>
      </div>

      <SectionCard title="Ratings" className="h-fit">
        <div className="flex flex-col gap-6">
          <RatingBreakdown rating={tutor.rating} breakdown={tutor.ratingBreakdown} />
          {tutor.reviews.length ? (
            <ReviewList reviews={tutor.reviews} />
          ) : (
            <ListEmptyState
              size="compact"
              className="m-0"
              message="Students rate a session after it ends. Ratings show here."
            />
          )}
        </div>
      </SectionCard>
    </div>
  );
}
