import { Link } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { CourseCatalogue } from "@/features/course-catalogue";
import { ADMIN_COURSES_ROUTE } from "@/lib/navigation";

export function CourseCataloguePage() {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Courses"
        description="The course catalogue: who takes each course, when it's offered and what it needs first."
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              render={<Link to={`${ADMIN_COURSES_ROUTE}/import`} />}
            >
              Import from CSV
            </Button>
            <Button render={<Link to={`${ADMIN_COURSES_ROUTE}/new`} />}>
              New course
            </Button>
          </div>
        }
      />
      <CourseCatalogue getEditHref={(id) => `${ADMIN_COURSES_ROUTE}/${id}`} />
    </div>
  );
}
