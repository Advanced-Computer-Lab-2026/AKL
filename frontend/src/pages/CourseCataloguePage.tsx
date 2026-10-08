import { Link } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { CourseCatalogue } from "@/features/course-catalogue";
import { ADMIN_COURSES_ROUTE } from "@/lib/navigation";

export function CourseCataloguePage() {
  return (
    <div className="flex max-w-[min(100%,1400px)] flex-col gap-6">
      <PageHeader
        title="Courses"
        description="The course catalogue: who takes each course, when it's offered and what it needs first."
        action={
          <Button render={<Link to={`${ADMIN_COURSES_ROUTE}/new`} />}>
            New course
          </Button>
        }
      />
      <CourseCatalogue getEditHref={(id) => `${ADMIN_COURSES_ROUTE}/${id}`} />
    </div>
  );
}
