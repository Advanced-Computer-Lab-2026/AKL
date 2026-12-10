import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchCourseOptions, fetchOpenSessions } from "../api";
import { useListParams } from "../hooks/useListParams";
import { plural } from "../labels";
import { CourseFilterField } from "./CourseFilterField";
import { SessionAction } from "./SessionAction";
import { SessionCard } from "./SessionCard";
import { SessionList } from "./SessionList";

interface OpenSessionsPanelProps {
  /** Changes when the student's own sessions change elsewhere on the page; reloads the list. */
  version: number;
  /** Called after joining, so the student's own list updates too. */
  onJoined: () => void;
}

/**
 * Upcoming sessions other students tutor that the student hasn't joined, soonest first, with
 * search and a course filter.
 */
export function OpenSessionsPanel({ version, onJoined }: OpenSessionsPanelProps) {
  const { query, update, setSearch } = useListParams();
  const courses = useApiResource(fetchCourseOptions);
  const sessions = useApiResource(fetchOpenSessions, query, version);
  const activeCount = Number(Boolean(query.course)) + Number(Boolean(query.q));
  const total = sessions.state.status === "ready" ? sessions.state.data.meta.total : null;

  const handleChange = () => {
    sessions.refresh();
    onJoined();
  };

  return (
    <section aria-labelledby="open-sessions" className="flex flex-col gap-4">
      <h2 id="open-sessions" className="font-heading text-xl font-semibold">
        Sessions you can join
      </h2>
      <SearchFilterBar
        searchValue={query.q}
        onSearch={setSearch}
        debounceMs={300}
        maxLength={100}
        searchLabel="Search sessions"
        placeholder="Search by title, course or tutor"
        filters={{
          activeCount,
          onClear: () => update({ course: "", q: "" }),
          panel: (
            <CourseFilterField
              id="session-course"
              courses={courses.state.status === "ready" ? courses.state.data.withTutors : []}
              value={query.course}
              onChange={(course) => update({ course })}
            />
          ),
        }}
      />
      <ListPanel
        title="Sessions you can join"
        isTitleVisible={false}
        description={total === null ? undefined : `${plural(total, "session")} coming up`}
        isBusy={sessions.state.status === "loading"}
        footer={
          total ? (
            sessions.state.status === "ready" && (
              <Pagination
                meta={sessions.state.data.meta}
                onPageChange={(page) => update({ page })}
                onPageSizeChange={(limit) => update({ limit })}
              />
            )
          ) : null
        }
      >
        <div className="px-5 pb-5">
          <ResourceContent state={sessions.state} onRetry={sessions.reload} loadingLabel="Loading sessions">
            {({ items }) => (
              <SessionList
                sessions={items}
                empty={
                  activeCount
                    ? "No sessions match. Try another course or clear the search."
                    : "No sessions are planned yet. Tutors add them from their Teaching tab."
                }
              >
                {(session) => (
                  <SessionCard
                    key={session.id}
                    session={session}
                    action={<SessionAction session={session} onChange={handleChange} />}
                  />
                )}
              </SessionList>
            )}
          </ResourceContent>
        </div>
      </ListPanel>
    </section>
  );
}
