import * as React from "react";

import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { SelectField } from "@/components/SelectField";
import { TextAreaField } from "@/components/TextAreaField";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { createSession, updateSession } from "../api";
import {
  draftFromSession,
  emptyDraft,
  toDetails,
  toNewSession,
  validateDraft,
  type SessionDraft,
  type SessionDraftErrors,
} from "../sessionForm";
import type { SessionDetail, TutorOffer } from "../types";
import { SessionModeField } from "./SessionModeField";
import { SessionTimeFields } from "./SessionTimeFields";

interface SessionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The student's active offers, to choose the course of a new session. */
  offers?: TutorOffer[];
  /** Start a new session for this offer. */
  offerId?: string;
  /** Change this session instead of adding one. Its time stays as it is. */
  session?: SessionDetail;
  onSaved: (session: SessionDetail) => void;
}

/** Schedule a revision session, or change one's details. */
export function SessionFormDialog({
  open,
  onOpenChange,
  offers = [],
  offerId,
  session,
  onSaved,
}: SessionFormDialogProps) {
  const { token } = useAuth();
  const isNew = !session;
  const [draft, setDraft] = React.useState<SessionDraft>(() =>
    session ? draftFromSession(session) : emptyDraft(offerId ?? (offers.length === 1 ? offers[0].id : "")),
  );
  const [errors, setErrors] = React.useState<SessionDraftErrors>({});
  const { isSaving, error, fieldErrors, submit } = useFormSubmit();
  const fieldError = (key: keyof SessionDraftErrors) => errors[key] ?? fieldErrors[key]?.[0];

  const change = (changes: Partial<SessionDraft>) => {
    setDraft((current) => ({ ...current, ...changes }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(changes)) delete next[key as keyof SessionDraft];
      return next;
    });
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const found = validateDraft(draft, isNew);
    setErrors(found);
    if (Object.keys(found).length || !token) return;
    void submit(async () => {
      const saved = isNew
        ? await createSession(token, toNewSession(draft))
        : await updateSession(token, session.id, toDetails(draft));
      onSaved(saved);
      onOpenChange(false);
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      medium
      title={isNew ? "Schedule a session" : "Change session"}
      subtitle={
        isNew
          ? "Students taking the course see it under Sessions and can join until it starts."
          : "Students who joined see the change. To move it to another time, cancel it and schedule a new one."
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        {isNew && !offerId && (
          <SelectField
            id="session-offer"
            label="Course"
            required
            value={draft.offerId}
            onChange={(event) => change({ offerId: event.target.value })}
          >
            <option value="">Choose a course you tutor</option>
            {offers.map((offer) => (
              <option key={offer.id} value={offer.id}>
                {offer.course.code} · {offer.course.name}
              </option>
            ))}
          </SelectField>
        )}
        {fieldError("offerId") && <p className="-mt-3 text-sm text-destructive">{fieldError("offerId")}</p>}
        <TextField
          id="session-title"
          label="Title"
          required
          maxLength={120}
          placeholder="e.g. Midterm revision: recursion and trees"
          value={draft.title}
          onChange={(event) => change({ title: event.target.value })}
          error={fieldError("title")}
        />
        {isNew && <SessionTimeFields draft={draft} errors={errors} onChange={change} />}
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <SessionModeField value={draft.mode} onChange={(mode) => change({ mode, location: "" })} />
          {draft.mode === "IN_PERSON" ? (
            <TextField
              id="session-location"
              label="Room"
              required
              maxLength={300}
              placeholder="e.g. C7.203 or H14"
              value={draft.location}
              onChange={(event) => change({ location: event.target.value })}
              error={fieldError("location")}
            />
          ) : (
            <p className="self-end pb-2 text-sm text-muted-foreground">
              Online sessions run as a video call in the session's chat, so no link is needed.
            </p>
          )}
        </div>
        <TextField
          id="session-capacity"
          label="Seats"
          required
          type="number"
          min={1}
          max={50}
          className="w-32"
          value={draft.capacity}
          onChange={(event) => change({ capacity: event.target.value })}
          error={fieldError("capacity")}
        />
        <TextAreaField
          id="session-description"
          label="What you'll cover (optional)"
          rows={3}
          maxLength={1000}
          placeholder="Topics, what to bring, what to read first"
          value={draft.description}
          onChange={(event) => change({ description: event.target.value })}
          error={fieldError("description")}
        />
        <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" size="lg" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" size="lg" disabled={isSaving}>
            {isSaving ? "Saving…" : isNew ? "Schedule session" : "Save changes"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
