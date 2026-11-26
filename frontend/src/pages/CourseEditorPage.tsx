import { useParams } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { ResourceContent } from "@/components/ResourceContent";
import { CourseForm, fetchCourse } from "@/features/course-catalogue";
import { useApiResource } from "@/hooks/useApiResource";
import { ADMIN_COURSES_ROUTE } from "@/lib/navigation";

function EditCourse({ courseId }: { courseId: string }) {
  const { state, reload } = useApiResource(fetchCourse, courseId);

  return (
    <ResourceContent
      state={state}
      onRetry={reload}
      loadingLabel="Loading course"
    >
      {(course) => (
        <CourseForm course={course} doneHref={ADMIN_COURSES_ROUTE} />
      )}
    </ResourceContent>
  );
}

export function CourseEditorPage() {
  const { courseId } = useParams();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={courseId ? "Edit course" : "New course"}
        backHref={ADMIN_COURSES_ROUTE}
        backLabel="Back to courses"
        description={
          courseId
            ? "Change the course's details and prerequisites."
            : "Add a course to the catalogue."
        }
      />
      {courseId ? (
        <EditCourse courseId={courseId} />
      ) : (
        <CourseForm doneHref={ADMIN_COURSES_ROUTE} />
      )}
    </div>
  );
}
