import { CalendarOff } from "lucide-react";
import { ListEmptyState } from "@/components/ListEmptyState";
import { formatTerm } from "@/lib/terms";
import { OfferingConflicts } from "./CopyOfferingsForm";
import * as React from "react";
import { Link } from "react-router";

import { IconLoader } from "@/components/IconLoader";
import { Dialog } from "@/components/Dialog";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { MAJOR_LABEL } from "@/lib/academic-enums";

import { fetchCourseOffering } from "../api";
import { getCourseHours } from "../curriculumHours";
import { DAY_LABEL, SLOT_TYPE_LABEL } from "../labels";
import type { CourseOffering, SlotGroup } from "../types";
import { formatClockRange } from "@/lib/dateTime";

interface OfferingDetailsDialogProps {
  offering: CourseOffering | null;
  onClose: () => void;
  editHref: (offeringId: string) => string;
}

export function OfferingDetailsDialog({
  offering,
  onClose,
  editHref,
}: OfferingDetailsDialogProps) {
  const { token } = useAuth();
  const [fetchedSlots, setFetchedSlots] = React.useState<SlotGroup[] | null>(
    null,
  );

  const offeringId = offering
    ? offering.id || (offering as unknown as Record<string, string>)._id
    : null;

  const hasEmbeddedSlots = Array.isArray(offering?.slots);

  React.useEffect(() => {
    if (!token || !offeringId || hasEmbeddedSlots) return;

    let isCancelled = false;
    fetchCourseOffering(token, offeringId)
      .then((data) => {
        if (!isCancelled) {
          setFetchedSlots(data.slots || []);
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setFetchedSlots([]);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [token, offeringId, hasEmbeddedSlots]);

  if (!offering) return null;

  const hours = getCourseHours(
    offering.course?.code,
    offering.course?.totalHours,
    offering.course,
  );

  const cohortLabels =
    offering.eligibleGroups && offering.eligibleGroups.length > 0
      ? Array.from(
          new Set(
            [...offering.eligibleGroups]
              .sort((a, b) => a.semester - b.semester)
              .map((g) =>
                g.semester < 5
                  ? `Semester ${g.semester}`
                  : `${MAJOR_LABEL[g.major] || g.major} S${g.semester}`,
              ),
          ),
        ).join(", ")
      : "Open / General";

  const instructorList =
    offering.instructors && offering.instructors.length > 0
      ? offering.instructors.map((i) => i.fullName).join(", ")
      : "None assigned";

  const termLabel = offering.term ? formatTerm(offering.term) : "Academic Term";

  const displaySlots = hasEmbeddedSlots
    ? (offering.slots ?? [])
    : (fetchedSlots ?? []);
  const isLoadingSlots = !hasEmbeddedSlots && fetchedSlots === null;

  return (
    <Dialog
      open={offering !== null}
      onOpenChange={(open) => !open && onClose()}
      overline={termLabel}
      title={`${offering.course?.code || "Course"} - ${offering.course?.name || "Offering Details"}`}
    >
      <div className="flex flex-col gap-5 max-w-2xl">
        {offeringId && (
          <OfferingConflicts key={offeringId} offeringId={offeringId} />
        )}
        <div className="flex items-center justify-between border-b pb-3">
          <StatusPill
            tone={offering.publicationStatus === "PUBLISHED" ? "on" : "off"}
          >
            {offering.publicationStatus === "PUBLISHED"
              ? "Published"
              : "Unpublished"}
          </StatusPill>
          <span className="text-xs text-muted-foreground font-medium">
            Credit Hours: {offering.course?.totalHours ?? hours.totalHours}
          </span>
        </div>

        <dl className="grid gap-2.5 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-6">
          <div className="contents">
            <dt className="font-semibold text-muted-foreground">
              Lecture Hours
            </dt>
            <dd>{hours.lectureHours}h</dd>
          </div>
          <div className="contents">
            <dt className="font-semibold text-muted-foreground">
              Tutorial Hours
            </dt>
            <dd>{hours.tutorialHours}h</dd>
          </div>
          <div className="contents">
            <dt className="font-semibold text-muted-foreground">Lab Hours</dt>
            <dd>{hours.labHours}h</dd>
          </div>
          <div className="contents">
            <dt className="font-semibold text-muted-foreground">
              Eligible Cohorts
            </dt>
            <dd>{cohortLabels}</dd>
          </div>
          <div className="contents">
            <dt className="font-semibold text-muted-foreground">Instructors</dt>
            <dd>{instructorList}</dd>
          </div>
        </dl>

        <div className="border-t pt-4 space-y-2.5">
          <h4 className="font-semibold text-sm">Available Timetable Slots</h4>
          {isLoadingSlots ? (
            <IconLoader label="Loading slots" size="sm" />
          ) : !displaySlots || displaySlots.length === 0 ? (
            <ListEmptyState
              icon={CalendarOff}
              message="No slots scheduled for this offering yet."
              className="m-0"
            />
          ) : (
            <div className="max-h-56 overflow-y-auto rounded-lg border">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="p-2 font-medium">Type</th>
                    <th className="p-2 font-medium">Day</th>
                    <th className="p-2 font-medium">Time</th>
                    <th className="p-2 font-medium">Room</th>
                    <th className="p-2 font-medium text-right">Capacity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {displaySlots.map((s, idx) => {
                    const remaining =
                      s.remainingCapacity !== undefined
                        ? s.remainingCapacity
                        : Math.max(
                            0,
                            (s.maxCapacity || 0) - (s.assignedCount || 0),
                          );
                    return (
                      <tr key={s.id || idx} className="hover:bg-muted/20">
                        <td className="p-2 font-medium">
                          {SLOT_TYPE_LABEL[s.type] || s.type}
                        </td>
                        <td className="p-2">{DAY_LABEL[s.day] || s.day}</td>
                        <td className="p-2 font-mono">
                          {formatClockRange(s.startTime, s.endTime)}
                        </td>
                        <td className="p-2 font-mono">{s.room}</td>
                        <td className="p-2 text-right">
                          <span className="font-semibold">
                            {s.assignedCount || 0}
                          </span>{" "}
                          / {s.maxCapacity}{" "}
                          <span className="text-muted-foreground">
                            ({remaining} left)
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t pt-4">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          {offeringId && (
            <Button
              nativeButton={false}
              render={<Link to={editHref(offeringId)} />}
            >
              Edit Offering
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
