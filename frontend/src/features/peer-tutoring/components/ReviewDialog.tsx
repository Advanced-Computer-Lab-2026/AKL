import * as React from "react";

import { Dialog } from "@/components/Dialog";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";

import { reviewSession } from "../api";
import { usePeerAction } from "../hooks/usePeerAction";
import type { MyReview } from "../types";
import { StarRatingInput } from "./StarRatingInput";

interface ReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sessionId: string;
  sessionTitle: string;
  tutorName: string;
  /** The student's earlier rating, to change it. */
  current: MyReview | null;
  onSaved: () => void;
}

/** Rate a session you attended, 1 to 5 stars with an optional comment. */
export function ReviewDialog({
  open,
  onOpenChange,
  sessionId,
  sessionTitle,
  tutorName,
  current,
  onSaved,
}: ReviewDialogProps) {
  const [rating, setRating] = React.useState(current?.rating ?? 0);
  const [comment, setComment] = React.useState(current?.comment ?? "");
  const [error, setError] = React.useState<string>();
  const { run, isBusy } = usePeerAction();

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (rating < 1) {
      setError("Choose from 1 to 5 stars.");
      return;
    }
    const isSaved = await run(
      (token) => reviewSession(token, sessionId, { rating, comment: comment.trim() }),
      current ? "Your rating was updated." : "Thanks for rating this session.",
      onSaved,
    );
    if (isSaved) onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={current ? "Change your rating" : "Rate this session"}
      overline={sessionTitle}
      subtitle={`Your rating helps other students find good tutors. ${tutorName} sees the stars and comment, not your name.`}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <StarRatingInput
          id="review-rating"
          label="How was it?"
          value={rating}
          onChange={(value) => {
            setRating(value);
            setError(undefined);
          }}
          error={error}
        />
        <TextAreaField
          id="review-comment"
          label="Comment (optional)"
          rows={4}
          maxLength={1000}
          value={comment}
          placeholder="What helped? What could be clearer?"
          onChange={(event) => setComment(event.target.value)}
        />
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" size="lg" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" size="lg" disabled={isBusy}>
            {isBusy ? "Saving…" : "Save rating"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
