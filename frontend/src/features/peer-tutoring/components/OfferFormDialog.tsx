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
  /** Courses the student passed and can ask to tutor (for a new request). */
  courses?: TeachableCourse[];
  /** Change what students read about this approved offer instead. */
  offer?: TutorOffer;
  /** Send this turned-down request again, starting from its old answers. */
  reapply?: TutorOffer;
  /** The student's grade in the offer's course, for the "show my grade" line. */
  grade?: string | null;
  onSaved: () => void;
}

const MIN_DESCRIPTION = 20;
const MIN_QUALIFICATIONS = 30;

/** A heading for one part of the form: who reads it. */
function FormPart({ title, note }: { title: string; note: string }) {
  return (
    <div className="border-b border-border pb-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="text-sm text-muted-foreground">{note}</p>
    </div>
  );
}

/**
 * Ask to tutor a course you passed (a coordinator approves it first), send a turned-down request
 * again, or change what students read about a course you already tutor.
 */
export function OfferFormDialog({
  open,
  onOpenChange,
  courses = [],
  offer,
  reapply,
  grade,
  onSaved,
}: OfferFormDialogProps) {
  const { token } = useAuth();
  const isApplying = !offer;
  const from = offer ?? reapply;
  const [courseId, setCourseId] = React.useState(
    reapply?.course.id ?? (courses.length === 1 ? courses[0].id : ""),
  );
  const [description, setDescription] = React.useState(from?.description ?? "");
  const [qualifications, setQualifications] = React.useState(reapply?.application?.qualifications ?? "");
  const [experience, setExperience] = React.useState(reapply?.application?.experience ?? "");
  const [showGrade, setShowGrade] = React.useState(from?.showGrade ?? false);
  const [localErrors, setLocalErrors] = React.useState<Record<string, string>>({});
  const { isSaving, error, fieldErrors, submit } = useFormSubmit();
  const chosenGrade = from ? grade : courses.find((course) => course.id === courseId)?.grade;
  const errorFor = (field: string) => localErrors[field] ?? fieldErrors[field]?.[0];
  /** Typing in a field clears its old error. */
  const edit = (field: string, set: (value: string) => void) => (value: string) => {
    set(value);
    if (!localErrors[field]) return;
    setLocalErrors((errors) => {
      const next = { ...errors };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (isApplying && !courseId) found.courseId = "Choose the course you'd like to tutor.";
    if (isApplying && qualifications.trim().length < MIN_QUALIFICATIONS) {
      found.qualifications = `Write at least ${MIN_QUALIFICATIONS} characters about why you're a good fit.`;
    }
    if (description.trim().length < MIN_DESCRIPTION) {
      found.description = `Write at least ${MIN_DESCRIPTION} characters about what you can help with.`;
    }
    setLocalErrors(found);
    if (Object.keys(found).length || !token) return;
    void submit(async () => {
      const body = { description: description.trim(), showGrade };
      if (offer) await updateOffer(token, offer.id, body);
      else {
        await createOffer(token, {
          ...body,
          courseId,
          qualifications: qualifications.trim(),
          experience: experience.trim(),
        });
      }
      onSaved();
      onOpenChange(false);
    });
  };

  const title = offer
    ? `Tutoring ${offer.course.code}`
    : reapply
      ? `Ask again to tutor ${reapply.course.code}`
      : "Ask to tutor a course";
  const subtitle = offer
    ? "What students read before they join your sessions."
    : "A coordinator reviews every request. Once approved, students find you under Find a tutor and you can schedule sessions.";

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} subtitle={subtitle}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        {reapply?.application?.reviewNote && (
          <Alert variant="info">
            <span>
              <span className="font-semibold">The coordinator's answer last time: </span>
              {reapply.application.reviewNote}
            </span>
          </Alert>
        )}
        {isApplying && (
          <>
            <FormPart title="For the coordinator" note="Only coordinators read this part." />
            {!reapply && (
              <div className="flex flex-col gap-1.5">
                <SelectField
                  id="offer-course"
                  label="Course"
                  required
                  value={courseId}
                  onChange={(event) => edit("courseId", setCourseId)(event.target.value)}
                >
                  <option value="">Choose a course you passed</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.code} · {course.name}
                      {course.grade ? ` (${course.grade})` : ""}
                    </option>
                  ))}
                </SelectField>
                {errorFor("courseId") && <p className="text-sm text-destructive">{errorFor("courseId")}</p>}
              </div>
            )}
            <TextAreaField
              id="offer-qualifications"
              label="What makes you a good fit to tutor it?"
              isRequired
              rows={4}
              maxLength={1000}
              placeholder="e.g. I got an A, I still have my solved tutorial sheets and my study group comes to me before every quiz."
              value={qualifications}
              onChange={(event) => edit("qualifications", setQualifications)(event.target.value)}
              error={errorFor("qualifications")}
            />
            <TextAreaField
              id="offer-experience"
              label="Experience helping others (optional)"
              rows={2}
              maxLength={500}
              placeholder="e.g. Teaching assistant in a club, tutoring at school, leading a study group."
              value={experience}
              onChange={(event) => setExperience(event.target.value)}
              error={errorFor("experience")}
            />
            <FormPart title="For students" note="Shown on your tutor card once you're approved." />
          </>
        )}
        <TextAreaField
          id="offer-description"
          label="What you can help with"
          isRequired
          rows={4}
          maxLength={1000}
          placeholder="e.g. I explain recursion with drawings, go through past midterms and answer questions on the assignments."
          value={description}
          onChange={(event) => edit("description", setDescription)(event.target.value)}
          error={errorFor("description")}
        />
        {chosenGrade && (
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <Checkbox checked={showGrade} onChange={(event) => setShowGrade(event.target.checked)} />
            <span>
              <span className="font-semibold">Show my grade ({chosenGrade}) to students</span>
              <span className="block text-muted-foreground">
                {isApplying
                  ? "The coordinator always sees it. Students only see it if you tick this."
                  : "Students see it on your tutor card. Leave it off to keep it private."}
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
            {isSaving ? "Sending…" : offer ? "Save changes" : "Send for approval"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
