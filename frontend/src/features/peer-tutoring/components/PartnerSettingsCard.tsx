import * as React from "react";
import { Link } from "react-router";

import { Alert } from "@/components/Alert";
import { MultiSelectField } from "@/components/MultiSelectField";
import { SectionCard } from "@/components/SectionCard";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { PEER_TEACHING_PATH } from "@/lib/routes";
import { toast } from "sonner";

import { saveProfile } from "../api";
import type { PeerCourse, PeerProfile, SeekableCourse } from "../types";
import { CourseChip } from "./CourseChip";
import { VisibilitySwitch } from "./VisibilitySwitch";

interface PartnerSettingsCardProps {
  profile: PeerProfile;
  seekable: SeekableCourse[];
  strengths: PeerCourse[];
  onSaved: () => void;
}

const MAX_SEEKING = 10;

/** What the student wants help with, what they can explain, and whether others can find them. */
export function PartnerSettingsCard({ profile, seekable, strengths, onSaved }: PartnerSettingsCardProps) {
  const { token } = useAuth();
  const [seeking, setSeeking] = React.useState(profile.seekingCourses.map((course) => course.id));
  const [isVisible, setIsVisible] = React.useState(profile.isPartnerVisible);
  const [bio, setBio] = React.useState(profile.bio);
  const { isSaving, error, fieldErrors, submit } = useFormSubmit();
  const tooMany = seeking.length > MAX_SEEKING;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (tooMany || !token) return;
    void submit(async () => {
      await saveProfile(token, { seekingCourseIds: seeking, isPartnerVisible: isVisible, bio: bio.trim() });
      toast.success("Your study-partner settings were saved.");
      onSaved();
    });
  };

  return (
    <SectionCard title="Your study profile">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">You can explain</span>
          {strengths.length ? (
            <div className="flex flex-wrap gap-1.5">
              {strengths.map((course) => (
                <CourseChip key={course.id} course={course} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Nothing yet.{" "}
              <Link to={PEER_TEACHING_PATH} className="font-semibold text-foreground underline underline-offset-2">
                Tutor a course you passed
              </Link>{" "}
              so partners know what you bring.
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <MultiSelectField
            id="seeking-courses"
            label="You'd like help with"
            placeholder="Choose courses"
            allLabel="All courses"
            value={seeking}
            onChange={setSeeking}
            options={seekable.map((course) => ({ value: course.id, label: `${course.code} · ${course.name}` }))}
          />
          {(tooMany || fieldErrors.seekingCourseIds) && (
            <p className="text-sm text-destructive">
              {tooMany ? `Choose at most ${MAX_SEEKING} courses.` : fieldErrors.seekingCourseIds?.[0]}
            </p>
          )}
        </div>
        <VisibilitySwitch
          id="partner-visible"
          label="Find me a study partner"
          description="Students who can explain what you need, and need what you can explain, see you as a match."
          isOn={isVisible}
          onToggle={() => setIsVisible((on) => !on)}
        />
        <TextAreaField
          id="partner-bio"
          label="About you (optional)"
          rows={3}
          maxLength={500}
          placeholder="When you like to study, on campus or online, how you like to work"
          value={bio}
          onChange={(event) => setBio(event.target.value)}
        />
        <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
        <Button type="submit" size="lg" disabled={isSaving || tooMany} className="self-end">
          {isSaving ? "Saving…" : "Save"}
        </Button>
      </form>
    </SectionCard>
  );
}
