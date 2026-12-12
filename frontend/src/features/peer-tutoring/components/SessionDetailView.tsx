import { Mail } from "lucide-react";
import * as React from "react";
import { Link } from "react-router";

import { SectionCard } from "@/components/SectionCard";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { peerTutorPath, sessionChatPath } from "@/lib/routes";

import { PHASE_LABEL, PHASE_TONE, plural } from "../labels";
import type { SessionDetail } from "../types";
import { AttendeeList } from "./AttendeeList";
import { CancelSessionDialog } from "./CancelSessionDialog";
import { CourseChip } from "./CourseChip";
import { ReviewDialog } from "./ReviewDialog";
import { SessionAction } from "./SessionAction";
import { SessionFacts } from "./SessionFacts";
import { SessionFormDialog } from "./SessionFormDialog";
import { StarRating } from "./StarRating";

interface SessionDetailViewProps {
  session: SessionDetail;
  onChange: () => void;
}

type OpenDialog = "edit" | "cancel" | "review" | null;

/** One session: its details and, depending on who is looking, join, rate, or edit and cancel. */
export function SessionDetailView({ session, onChange }: SessionDetailViewProps) {
  const [dialog, setDialog] = React.useState<OpenDialog>(null);
  const close = (open: boolean) => !open && setDialog(null);
  const canManage = session.isMine && session.phase === "UPCOMING";

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <SectionCard className="min-w-0">
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <CourseChip course={session.course} withName />
            <StatusPill tone={PHASE_TONE[session.phase]}>{PHASE_LABEL[session.phase]}</StatusPill>
            {session.isJoined && <StatusPill tone="on">You joined</StatusPill>}
          </div>
          {session.phase === "CANCELLED" && (
            <p className="rounded-large border border-dashed border-destructive/40 px-4 py-3 text-sm">
              <span className="font-semibold">Cancelled by the tutor.</span>{" "}
              {session.cancelReason ?? "No reason was given."}
            </p>
          )}
          <SessionFacts session={session} />
          {session.description && (
            <div>
              <h2 className="mb-1 text-sm font-semibold">What it covers</h2>
              <p className="whitespace-pre-line text-pretty">{session.description}</p>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
            <SessionAction session={session} onChange={onChange} isPrimary />
            {(session.isMine || session.isJoined) && (
              <Button size="lg" variant="outline" nativeButton={false} render={<Link to={sessionChatPath(session.id)} />}>
                Open chat
              </Button>
            )}
            {session.canReview && (
              <Button size="lg" variant={session.myReview ? "outline" : "default"} onClick={() => setDialog("review")}>
                {session.myReview ? "Change your rating" : "Rate this session"}
              </Button>
            )}
            {canManage && (
              <>
                <Button size="lg" onClick={() => setDialog("edit")}>
                  Change details
                </Button>
                <Button size="lg" variant="destructive" onClick={() => setDialog("cancel")}>
                  Cancel session
                </Button>
              </>
            )}
            {session.myReview && (
              <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                You rated it <StarRating value={session.myReview.rating} />
              </span>
            )}
          </div>
        </div>
      </SectionCard>

      <div className="flex flex-col gap-6">
        {session.isMine ? (
          <SectionCard
            title="Students"
            aside={
              <span className="text-sm text-muted-foreground tabular-nums">
                {session.attendeeCount} / {session.capacity}
              </span>
            }
          >
            <AttendeeList attendees={session.attendees ?? []} />
          </SectionCard>
        ) : (
          <SectionCard title="Tutor">
            <div className="flex flex-col gap-3">
              <Link
                to={peerTutorPath(session.offerId)}
                className="w-fit font-heading text-lg font-semibold underline-offset-2 hover:underline"
              >
                {session.tutor.fullName}
              </Link>
              {session.tutorEmail ? (
                <a
                  href={`mailto:${session.tutorEmail}`}
                  className="inline-flex w-fit items-center gap-2 text-sm underline decoration-dotted underline-offset-2 hover:decoration-solid"
                >
                  <Mail aria-hidden="true" className="size-4" />
                  {session.tutorEmail}
                </a>
              ) : (
                <p className="text-sm text-muted-foreground">Join to see how to reach your tutor.</p>
              )}
            </div>
          </SectionCard>
        )}
        {(session.phase === "ENDED" || session.reviewSummary.count > 0) && (
          <SectionCard title="Ratings">
            <p className="flex items-center gap-3">
              <StarRating value={session.reviewSummary.average} size="md" />
              <span className="text-sm text-muted-foreground">
                {session.reviewSummary.count
                  ? `${session.reviewSummary.average?.toFixed(1)} from ${plural(session.reviewSummary.count, "rating")}`
                  : "No ratings yet"}
              </span>
            </p>
          </SectionCard>
        )}
      </div>

      {dialog === "edit" && (
        <SessionFormDialog open onOpenChange={close} session={session} onSaved={onChange} />
      )}
      {dialog === "cancel" && (
        <CancelSessionDialog open onOpenChange={close} session={session} onCancelled={onChange} />
      )}
      {dialog === "review" && (
        <ReviewDialog
          open
          onOpenChange={close}
          sessionId={session.id}
          sessionTitle={session.title}
          tutorName={session.tutor.fullName}
          current={session.myReview}
          onSaved={onChange}
        />
      )}
    </div>
  );
}
