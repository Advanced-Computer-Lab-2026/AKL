import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { CourseImportView } from "@/features/course-import";
import { ADMIN_COURSES_ROUTE } from "@/lib/navigation";

export function CourseImportPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Import courses"
        description="Add or update many catalogue courses at once from a CSV file. The whole file is checked first, and nothing is saved unless every row is valid."
        action={
          <Button variant="outline" render={<Link to={ADMIN_COURSES_ROUTE} />}>
            <ArrowLeft />
            Back to courses
          </Button>
        }
      />
      <CourseImportView />
    </div>
  );
}
