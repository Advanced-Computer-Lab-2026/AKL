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
import type { PeerSession, TutorOffer } from "../types";
import { OfferCard } from "./OfferCard";
import { OfferFormDialog } from "./OfferFormDialog";
import { SessionFormDialog } from "./SessionFormDialog";

type OpenDialog =
  | { kind: "new-offer" }
  | { kind: "reapply"; offer: TutorOffer }
  | { kind: "edit-offer"; offer: TutorOffer }
  | { kind: "remove-offer"; offer: TutorOffer }
  | { kind: "schedule"; offerId?: string }
  | null;

const REMOVE_TEXT: Record<TutorOffer["status"], { title: string; description: string; confirm: string; done: string }> = {
  PENDING: {
    title: "Withdraw your request to tutor",
    description: "The coordinator won't review it. You can ask again later.",
    confirm: "Withdraw",
    done: "Request withdrawn for",
  },
  REJECTED: {
    title: "Remove your request to tutor",
    description: "It and the coordinator's answer are removed. You can ask again later.",
    confirm: "Remove",
    done: "Request removed for",
  },
  ACTIVE: {
    title: "Stop tutoring",
    description: "It never had a session, so it is removed completely. You'd need a coordinator's approval to tutor it again.",
    confirm: "Remove",
    done: "You no longer tutor",
  },
  PAUSED: {
    title: "Stop tutoring",
    description: "It never had a session, so it is removed completely. You'd need a coordinator's approval to tutor it again.",
    confirm: "Remove",
    done: "You no longer tutor",
  },
};

/** The student as a tutor: each course they tutor (or asked to), with its upcoming sessions inside. */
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
  const sessionsByOffer = React.useMemo(() => {
    const byOffer = new Map<string, PeerSession[]>();
    if (sessions.state.status !== "ready") return byOffer;
    for (const session of sessions.state.data.upcoming) {
      if (session.role !== "HOST" || session.phase === "CANCELLED") continue;
      byOffer.set(session.offerId, [...(byOffer.get(session.offerId) ?? []), session]);
    }
    return byOffer;
  }, [sessions.state]);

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
    run((token) => deleteOffer(token, offer.id), `${REMOVE_TEXT[offer.status].done} ${offer.course.code}.`, () => {
      setDialog(null);
      reloadAll();
    });

  return (
    <div className="flex flex-col gap-6">
      <SectionCard
        title="Courses you tutor"
        className="min-w-0"
        aside={
          untaught.length > 0 && (
            <Button size="lg" onClick={() => setDialog({ kind: "new-offer" })}>
              <Plus aria-hidden="true" />
              Ask to tutor a course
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
                    ? `You passed ${teachable.length} ${teachable.length === 1 ? "course" : "courses"} you can tutor. Ask to tutor one; once a coordinator approves, you can schedule sessions.`
                    : "You can tutor a course once you've passed it. Passed courses show here from your record."
                }
              />
            ) : (
              <ul className="grid items-start gap-4 lg:grid-cols-2">
                {list.map((offer) => (
                  <OfferCard
                    key={offer.id}
                    offer={offer}
                    sessions={sessionsByOffer.get(offer.id) ?? []}
                    isBusy={isBusy}
                    onSchedule={() => setDialog({ kind: "schedule", offerId: offer.id })}
                    onEdit={() => setDialog({ kind: "edit-offer", offer })}
                    onTogglePause={() => togglePause(offer)}
                    onRemove={() => setDialog({ kind: "remove-offer", offer })}
                    onReapply={() => setDialog({ kind: "reapply", offer })}
                  />
                ))}
              </ul>
            )
          }
        </ResourceContent>
      </SectionCard>

      {dialog?.kind === "new-offer" && (
        <OfferFormDialog open onOpenChange={close} courses={untaught} onSaved={reloadAll} />
      )}
      {dialog?.kind === "reapply" && (
        <OfferFormDialog
          open
          onOpenChange={close}
          reapply={dialog.offer}
          grade={teachable.find((course) => course.offerId === dialog.offer.id)?.grade}
          onSaved={reloadAll}
        />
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
          title={`${REMOVE_TEXT[dialog.offer.status].title} ${dialog.offer.course.code}?`}
          description={REMOVE_TEXT[dialog.offer.status].description}
          confirmLabel={REMOVE_TEXT[dialog.offer.status].confirm}
          isBusy={isBusy}
          onConfirm={() => removeOffer(dialog.offer)}
        />
      )}
    </div>
  );
}
