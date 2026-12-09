import * as React from "react";

import { Alert } from "@/components/Alert";
import { Checkbox } from "@/components/Checkbox";
import { Dialog } from "@/components/Dialog";
import { SelectField } from "@/components/SelectField";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { createOffer, updateOffer } from "../api";
import type { TeachableCourse, TutorOffer } from "../types";

interface OfferFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Courses the student passed and doesn't tutor yet (for a new offer). */
  courses?: TeachableCourse[];
  /** Change this offer instead of adding one. */
  offer?: TutorOffer;
  /** The student's grade in the offer's course, for the "show my grade" line. */
  grade?: string | null;
  onSaved: () => void;
}

const MIN_DESCRIPTION = 20;

/** Start tutoring a course you passed, or change what you say about it. */
export function OfferFormDialog({
  open,
  onOpenChange,
  courses = [],
  offer,
  grade,
  onSaved,
}: OfferFormDialogProps) {
  const { token } = useAuth();
  const [courseId, setCourseId] = React.useState(courses.length === 1 ? courses[0].id : "");
  const [description, setDescription] = React.useState(offer?.description ?? "");
  const [showGrade, setShowGrade] = React.useState(offer?.showGrade ?? false);
  const [localErrors, setLocalErrors] = React.useState<Record<string, string>>({});
  const { isSaving, error, fieldErrors, submit } = useFormSubmit();
  const chosenGrade = offer ? grade : courses.find((course) => course.id === courseId)?.grade;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (!offer && !courseId) found.courseId = "Choose the course you'll tutor.";
    if (description.trim().length < MIN_DESCRIPTION) {
      found.description = `Write at least ${MIN_DESCRIPTION} characters about what you can help with.`;
    }
    setLocalErrors(found);
    if (Object.keys(found).length || !token) return;
    void submit(async () => {
      const body = { description: description.trim(), showGrade };
      if (offer) await updateOffer(token, offer.id, body);
      else await createOffer(token, { ...body, courseId });
      onSaved();
      onOpenChange(false);
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={offer ? `Tutoring ${offer.course.code}` : "Tutor a course"}
      subtitle={
        offer
          ? "What students read before they join your sessions."
          : "You can tutor any course you passed. Students find you under Find a tutor."
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        {!offer && (
          <div className="flex flex-col gap-1.5">
            <SelectField
              id="offer-course"
              label="Course"
              required
              value={courseId}
              onChange={(event) => setCourseId(event.target.value)}
            >
              <option value="">Choose a course you passed</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code} · {course.name}
                </option>
              ))}
            </SelectField>
            {(localErrors.courseId ?? fieldErrors.courseId?.[0]) && (
              <p className="text-sm text-destructive">{localErrors.courseId ?? fieldErrors.courseId?.[0]}</p>
            )}
          </div>
        )}
        <TextAreaField
          id="offer-description"
          label="What you can help with"
          isRequired
          rows={5}
          maxLength={1000}
          placeholder="e.g. I explain recursion with drawings, go through past midterms and answer questions on the assignments."
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          error={localErrors.description ?? fieldErrors.description?.[0]}
        />
        {chosenGrade && (
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <Checkbox checked={showGrade} onChange={(event) => setShowGrade(event.target.checked)} />
            <span>
              <span className="font-semibold">Show my grade ({chosenGrade})</span>
              <span className="block text-muted-foreground">
                Students see it on your tutor card. Leave it off to keep it private.
              </span>
            </span>
          </label>
        )}
        <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" size="lg" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" size="lg" disabled={isSaving}>
            {isSaving ? "Saving…" : offer ? "Save changes" : "Start tutoring"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
