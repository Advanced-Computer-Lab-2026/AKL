import { Link } from "react-router";

import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { PEER_TEACHING_PATH } from "@/lib/routes";

import { fetchCourseOptions, fetchTutors } from "../api";
import { useListParams } from "../hooks/useListParams";
import { plural } from "../labels";
import { CourseFilterField } from "./CourseFilterField";
import { TutorCard } from "./TutorCard";

/** Students who tutor a course, best rated first, with a search and a course filter. */
export function FindTutorsView() {
  const { query, update, setSearch } = useListParams();
  const courses = useApiResource(fetchCourseOptions);
  const tutors = useApiResource(fetchTutors, query);
  const withTutors = courses.state.status === "ready" ? courses.state.data.withTutors : [];
  const activeCount = Number(Boolean(query.course)) + Number(Boolean(query.q));
  const total = tutors.state.status === "ready" ? tutors.state.data.meta.total : null;
  const courseName = withTutors.find((course) => course.id === query.course)?.code;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5">
      <SearchFilterBar
        searchValue={query.q}
        onSearch={setSearch}
        debounceMs={300}
        maxLength={100}
        searchLabel="Search tutors"
        placeholder="Search by course code, course name or tutor"
        filters={{
          activeCount,
          onClear: () => update({ course: "", q: "" }),
          panel: (
            <CourseFilterField
              id="tutor-course"
              courses={withTutors}
              value={query.course}
              onChange={(course) => update({ course })}
            />
          ),
        }}
      />
      <ListPanel
        title="Tutors"
        description={
          total === null
            ? undefined
            : `${plural(total, "tutor")}${courseName ? ` for ${courseName}` : ""}, best rated first`
        }
        isBusy={tutors.state.status === "loading"}
        className="flex-1"
        footer={
          tutors.state.status === "ready" &&
          tutors.state.data.meta.total > 0 && (
            <Pagination
              meta={tutors.state.data.meta}
              onPageChange={(page) => update({ page })}
              onPageSizeChange={(limit) => update({ limit })}
            />
          )
        }
      >
        <div className="px-5 pb-5">
          <ResourceContent state={tutors.state} onRetry={tutors.reload} loadingLabel="Loading tutors">
            {({ items }) =>
              items.length === 0 ? (
                <ListEmptyState
                  className="m-0"
                  title={activeCount ? "No tutors match" : "No tutors yet"}
                  message={
                    activeCount
                      ? "Try another course or clear the search."
                      : "Nobody is tutoring yet. If you passed a course, you can be the first."
                  }
                >
                  {activeCount ? (
                    <Button variant="outline" size="lg" onClick={() => update({ course: "", q: "" })}>
                      Clear filters
                    </Button>
                  ) : (
                    <Button size="lg" nativeButton={false} render={<Link to={PEER_TEACHING_PATH} />}>
                      Start tutoring
                    </Button>
                  )}
                </ListEmptyState>
              ) : (
                <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                  {items.map((offer) => (
                    <TutorCard key={offer.id} offer={offer} />
                  ))}
                </ul>
              )
            }
          </ResourceContent>
        </div>
      </ListPanel>
    </div>
  );
}
