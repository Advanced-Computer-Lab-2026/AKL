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
  const rows = course
    ? [
        ["Type", COURSE_TYPE_LABEL[course.courseType]],
        ["Faculty", FACULTY_LABEL[course.faculty]],
        ["Lectures", course.lectures.join(", ") || "None"],
        ["Tutorials", course.tutorials.join(", ") || "None"],
        ["Labs", course.labs.join(", ") || "None"],
        ["Total credit hours", course.totalCreditHours],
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
          course.prerequisites.length > 0
            ? course.prerequisites
                .map(
                  (prerequisite) => `${prerequisite.code} ${prerequisite.name}`,
                )
                .join(", ")
            : "None",
        ],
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
          <StatusPill tone={course.isAvailable ? "default" : "muted"}>
            {course.isAvailable ? "Available" : "Deleted"}
          </StatusPill>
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
