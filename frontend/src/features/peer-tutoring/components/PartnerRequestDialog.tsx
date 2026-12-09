import * as React from "react";

import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { SelectField } from "@/components/SelectField";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { toast } from "sonner";

import { requestPartner } from "../api";
import type { PartnerMatch, PeerCourse } from "../types";

interface PartnerRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  match: PartnerMatch;
  /** The courses the student tutors. */
  strengths: PeerCourse[];
  onSent: () => void;
}

/** Ask a student to be study partners: you explain one course, they explain another. */
export function PartnerRequestDialog({ open, onOpenChange, match, strengths, onSent }: PartnerRequestDialogProps) {
  const { token } = useAuth();
  const preferred = match.youCanHelp.find((course) => strengths.some((s) => s.id === course.id));
  const [offeredCourseId, setOffered] = React.useState(preferred?.id ?? strengths[0]?.id ?? "");
  const [wantedCourseId, setWanted] = React.useState(match.canHelpYou[0]?.id ?? "");
  const [message, setMessage] = React.useState("");
  const { isSaving, error, submit } = useFormSubmit();
  const firstName = match.student.fullName.split(" ")[0];

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!token) return;
    void submit(async () => {
      await requestPartner(token, {
        recipientId: match.student.id,
        offeredCourseId,
        wantedCourseId,
        message: message.trim(),
      });
      toast.success(`Request sent to ${firstName}.`);
      onSent();
      onOpenChange(false);
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Partner with ${match.student.fullName}`}
      subtitle="One to one: you each explain a course you're strong in. Your emails are shared once they accept."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <SelectField
          id="partner-wanted"
          label={`${firstName} explains`}
          required
          value={wantedCourseId}
          onChange={(event) => setWanted(event.target.value)}
        >
          {match.canHelpYou.map((course) => (
            <option key={course.id} value={course.id}>
              {course.code} · {course.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          id="partner-offered"
          label="You explain"
          required
          value={offeredCourseId}
          onChange={(event) => setOffered(event.target.value)}
        >
          {strengths.map((course) => (
            <option key={course.id} value={course.id}>
              {course.code} · {course.name}
              {match.youCanHelp.some((wanted) => wanted.id === course.id) ? ` (${firstName} wants this)` : ""}
            </option>
          ))}
        </SelectField>
        <TextAreaField
          id="partner-message"
          label="Message (optional)"
          rows={3}
          maxLength={500}
          placeholder="e.g. Want to meet Sundays after the last lecture?"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
        <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" size="lg" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" size="lg" disabled={isSaving || offeredCourseId === wantedCourseId}>
            {isSaving ? "Sending…" : "Send request"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
