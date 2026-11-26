import { PageHeader } from "@/components/PageHeader";
import { CourseImportView } from "@/features/course-import";
import { ADMIN_COURSES_ROUTE } from "@/lib/navigation";

export function CourseImportPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Import courses"
        backHref={ADMIN_COURSES_ROUTE}
        backLabel="Back to courses"
        description="Add or update many catalogue courses at once from a CSV file. The whole file is checked first, and nothing is saved unless every row is valid."
      />
      <CourseImportView />
    </div>
  );
}
