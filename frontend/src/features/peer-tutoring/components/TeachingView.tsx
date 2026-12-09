import { Plus } from "lucide-react";
import * as React from "react";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ResourceContent } from "@/components/ResourceContent";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";

import { deleteOffer, fetchCourseOptions, fetchMyOffers, fetchMySessions, updateOffer } from "../api";
import { usePeerAction } from "../hooks/usePeerAction";
import type { TutorOffer } from "../types";
import { OfferCard } from "./OfferCard";
import { OfferFormDialog } from "./OfferFormDialog";
import { SessionAction } from "./SessionAction";
import { SessionCard } from "./SessionCard";
import { SessionFormDialog } from "./SessionFormDialog";
import { SessionList } from "./SessionList";

type OpenDialog =
  | { kind: "new-offer" }
  | { kind: "edit-offer"; offer: TutorOffer }
  | { kind: "remove-offer"; offer: TutorOffer }
  | { kind: "schedule"; offerId?: string }
  | null;

/** The student as a tutor: the courses they tutor and the sessions they run. */
export function TeachingView() {
  const offers = useApiResource(fetchMyOffers);
  const courses = useApiResource(fetchCourseOptions);
  const sessions = useApiResource(fetchMySessions);
  const [dialog, setDialog] = React.useState<OpenDialog>(null);
  const { run, isBusy } = usePeerAction();
  const close = (open: boolean) => !open && setDialog(null);

  const teachable = courses.state.status === "ready" ? courses.state.data.teachable : [];
  const untaught = teachable.filter((course) => !course.offerId);
  const myOffers = offers.state.status === "ready" ? offers.state.data : [];
  const activeOffers = myOffers.filter((offer) => offer.status === "ACTIVE");
  const hosting =
    sessions.state.status === "ready" ? sessions.state.data.upcoming.filter((s) => s.role === "HOST") : [];

  const reloadAll = () => {
    offers.refresh();
    courses.refresh();
    sessions.refresh();
  };

  const togglePause = (offer: TutorOffer) =>
    run(
      (token) => updateOffer(token, offer.id, { status: offer.status === "ACTIVE" ? "PAUSED" : "ACTIVE" }),
      offer.status === "ACTIVE"
        ? `${offer.course.code} is paused. Students won't find you for it until you resume.`
        : `${offer.course.code} is back on. Students can find you again.`,
      offers.refresh,
    );

  const removeOffer = (offer: TutorOffer) =>
    run((token) => deleteOffer(token, offer.id), `You no longer tutor ${offer.course.code}.`, () => {
      setDialog(null);
      reloadAll();
    });

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <SectionCard
        title="Courses you tutor"
        className="min-w-0"
        aside={
          untaught.length > 0 && (
            <Button size="lg" onClick={() => setDialog({ kind: "new-offer" })}>
              <Plus aria-hidden="true" />
              Tutor a course
            </Button>
          )
        }
      >
        <ResourceContent state={offers.state} onRetry={offers.reload} loadingLabel="Loading your courses">
          {(list) =>
            list.length === 0 ? (
              <ListEmptyState
                className="m-0"
                title={teachable.length ? "Share what you're good at" : "Nothing to tutor yet"}
                message={
                  teachable.length
                    ? `You passed ${teachable.length} ${teachable.length === 1 ? "course" : "courses"} you can tutor. Pick one, say how you can help, then schedule a session.`
                    : "You can tutor a course once you've passed it. Passed courses show here from your record."
                }
              />
            ) : (
              <ul className="grid gap-4 2xl:grid-cols-2">
                {list.map((offer) => (
                  <OfferCard
                    key={offer.id}
                    offer={offer}
                    isBusy={isBusy}
                    onSchedule={() => setDialog({ kind: "schedule", offerId: offer.id })}
                    onEdit={() => setDialog({ kind: "edit-offer", offer })}
                    onTogglePause={() => togglePause(offer)}
                    onRemove={() => setDialog({ kind: "remove-offer", offer })}
                  />
                ))}
              </ul>
            )
          }
        </ResourceContent>
      </SectionCard>

      <SectionCard
        title="Sessions you're running"
        className="h-fit"
        aside={
          activeOffers.length > 0 && (
            <Button size="lg" variant="outline" onClick={() => setDialog({ kind: "schedule" })}>
              <Plus aria-hidden="true" />
              New session
            </Button>
          )
        }
      >
        <ResourceContent state={sessions.state} onRetry={sessions.reload} loadingLabel="Loading your sessions">
          {() => (
            <SessionList
              sessions={hosting}
              empty={
                activeOffers.length
                  ? "No sessions planned. Schedule one and students taking the course can join."
                  : "Tutor a course first, then schedule sessions for it."
              }
            >
              {(session) => (
                <SessionCard
                  key={session.id}
                  session={session}
                  action={<SessionAction session={session} onChange={sessions.refresh} />}
                />
              )}
            </SessionList>
          )}
        </ResourceContent>
      </SectionCard>

      {dialog?.kind === "new-offer" && (
        <OfferFormDialog open onOpenChange={close} courses={untaught} onSaved={reloadAll} />
      )}
      {dialog?.kind === "edit-offer" && (
        <OfferFormDialog
          open
          onOpenChange={close}
          offer={dialog.offer}
          grade={teachable.find((course) => course.offerId === dialog.offer.id)?.grade}
          onSaved={offers.refresh}
        />
      )}
      {dialog?.kind === "schedule" && (
        <SessionFormDialog
          open
          onOpenChange={close}
          offers={activeOffers}
          offerId={dialog.offerId}
          onSaved={reloadAll}
        />
      )}
      {dialog?.kind === "remove-offer" && (
        <ConfirmDialog
          open
          onOpenChange={close}
          title={`Stop tutoring ${dialog.offer.course.code}?`}
          description="It never had a session, so it is removed completely. You can add it again later."
          confirmLabel="Remove"
          isBusy={isBusy}
          onConfirm={() => removeOffer(dialog.offer)}
        />
      )}
    </div>
  );
}
