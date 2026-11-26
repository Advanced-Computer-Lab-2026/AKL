import type * as React from "react";
import { Link } from "react-router";

import { Dialog } from "@/components/Dialog";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { MAJOR_LABEL, SEASON_LABEL } from "@/lib/academic-enums";

import { COURSE_TYPE_LABEL, FACULTY_LABEL } from "../labels";
import type { CatalogueCourse } from "../types";

interface CourseDetailsDialogProps {
  /** The course to show; the dialog is closed while this is null. */
  course: CatalogueCourse | null;
  onClose: () => void;
  editHref: (courseId: string) => string;
}

export function CourseDetailsDialog({
  course,
  onClose,
  editHref,
}: CourseDetailsDialogProps) {
  const rows: [string, React.ReactNode][] = course
    ? [
        ["Type", COURSE_TYPE_LABEL[course.courseType]],
        ["Faculty", FACULTY_LABEL[course.faculty]],
        ["Lecture hours", course.lectureHours],
        ["Tutorial hours", course.tutorialHours],
        ["Lab hours", course.labHours],
        ["Total hours", course.totalHours],
        ["Majors", course.majors.map((major) => MAJOR_LABEL[major]).join(", ")],
        ["Recommended semester", course.recommendedSemester],
        [
          "Offered in",
          course.offeringSeasons
            .map((season) => SEASON_LABEL[season])
            .join(", "),
        ],
        [
          "Prerequisites",
          course.prerequisites.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5">
              {course.prerequisites.map((prerequisite) => (
                <li key={prerequisite.id} title={prerequisite.name}>
                  <StatusPill className="px-2.5 py-0.5 tabular-nums">
                    {prerequisite.code}
                  </StatusPill>
                </li>
              ))}
            </ul>
          ) : (
            "None"
          ),
        ],
        ["Status", course.isAvailable ? "Available" : "Deleted"],
      ]
    : [];

  return (
    <Dialog
      open={course !== null}
      onOpenChange={(open) => !open && onClose()}
      overline={course?.code}
      title={course?.name ?? "Course"}
    >
      {course && (
        <div className="flex flex-col gap-5">
          <dl className="grid gap-3 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-6">
            {rows.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="font-semibold text-muted-foreground">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div>
            <Button render={<Link to={editHref(course.id)} />}>
              Edit course
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
