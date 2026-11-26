import { BookOpen, SearchX } from "lucide-react";
import * as React from "react";

import { ListEmptyState } from "@/components/ListEmptyState";
import { Pagination } from "@/components/Pagination";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { useClientPagination } from "@/hooks/useClientPagination";

import type { StudentGraduationPlan } from "../api";
import {
  isBehind,
  missingPrerequisites,
  rankInTerm,
  termKey,
  termName,
  type AssignmentMap,
} from "../planRules";
import { TermCourses, type TermRow } from "./TermCourses";

/** Why a course is locked here, and the notes worth knowing about it. */
function courseRow(
  data: StudentGraduationPlan,
  index: number,
  map: AssignmentMap,
  course: StudentGraduationPlan["courses"][number],
): TermRow {
  const term = data.terms[index];
  const key = termKey(term);
  const assignedTo = map.get(course.courseId);
  const elsewhere =
    assignedTo !== undefined && assignedTo !== key
      ? data.terms.find((t) => termKey(t) === assignedTo)
      : undefined;
  const missing = missingPrerequisites(course, index, map, data.terms);
  const notes: string[] = [];
  if (!course.history && course.recommendedSemester === term.semester) {
    notes.push(`Usually taken in semester ${term.semester}`);
  }
  if (!course.history && isBehind(course, term)) {
    notes.push(
      `Behind: usually taken in semester ${course.recommendedSemester}`,
    );
  }
  if (course.history === "FAILED") notes.push("Failed before");
  if (course.history === "UNATTENDED") {
    notes.push("Dropped for attendance before");
  }
  if (course.isMandatory && !course.hasExitExam) notes.push("Mandatory");
  const prerequisiteNotes: {
    code: string;
    state: "FAILED" | "IN_PROGRESS";
  }[] = [];
  for (const p of course.prerequisites) {
    if (p.state === "FAILED") {
      prerequisiteNotes.push({ code: p.courseCode, state: "FAILED" });
    }
    if (p.state === "IN_PROGRESS" && index > 0) {
      prerequisiteNotes.push({ code: p.courseCode, state: "IN_PROGRESS" });
    }
  }
  const missingCodes = missing.map((p) => p.courseCode);
  return {
    kind: "course",
    course,
    isChecked: assignedTo === key,
    lockedBecause: course.hasExitExam
      ? "Exit exam approved"
      : elsewhere
        ? `Planned in ${termName(elsewhere)}`
        : missingCodes.length > 0
          ? `Take ${missingCodes.join(", ")} first`
          : null,
    missingPrerequisites:
      !course.hasExitExam && !elsewhere ? missingCodes : [],
    prerequisiteNotes,
    notes,
  };
}

const isLocked = (row: TermRow) =>
  row.kind === "course" && !row.isChecked && row.lockedBecause !== null;

/**
 * The rows of one term: the courses registered now, then the courses that can
 * be planned (those usually taken in this semester first), then the locked ones.
 */
export function rowsFor(
  data: StudentGraduationPlan,
  index: number,
  map: AssignmentMap,
): TermRow[] {
  const term = data.terms[index];
  const key = termKey(term);
  const registered: TermRow[] = term.registered.map((c) => ({
    kind: "registered",
    ...c,
  }));
  // Summer lists every remaining course not planned in another term; Winter and
  // Spring keep a course planned elsewhere, locked with where it went.
  const isSummer = term.season === "SUMMER";
  const planned = data.courses
    .filter((course) => course.offeredIn.includes(key))
    .filter((course) => {
      const assignedTo = map.get(course.courseId);
      return !isSummer || assignedTo === undefined || assignedTo === key;
    })
    .map((course) => ({ course, row: courseRow(data, index, map, course) }))
    .sort(
      (a, b) =>
        Number(isLocked(a.row)) - Number(isLocked(b.row)) ||
        rankInTerm(a.course, term) - rankInTerm(b.course, term) ||
        a.course.courseCode.localeCompare(b.course.courseCode),
    )
    .map(({ row }) => row);
  return [...registered, ...planned];
}

/** Whether a row's code or name contains every word of the search. */
function matches(row: TermRow, search: string) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const code =
    row.kind === "registered" ? row.courseCode : row.course.courseCode;
  const name = row.kind === "registered" ? row.name : row.course.name;
  const text = `${code} ${name}`.toLowerCase();
  return words.every((word) => text.includes(word));
}

interface TermPanelProps {
  rows: TermRow[];
  name: string;
  canEdit: boolean;
  onToggle: (courseId: string) => void;
}

/** One term's courses, searchable, with their own pagination (reset when the term changes). */
export function TermPanel({ rows, name, canEdit, onToggle }: TermPanelProps) {
  const [search, setSearch] = React.useState("");
  const shown = rows.filter((row) => matches(row, search));
  const { pageItems, meta, setPage, setPageSize, resetPage } =
    useClientPagination(shown);

  if (rows.length === 0) {
    return (
      <ListEmptyState
        icon={BookOpen}
        message={`None of the student's remaining courses is offered in ${name}.`}
        className="m-0"
      />
    );
  }
  return (
    <>
      <SearchFilterBar
        searchValue={search}
        onSearch={(value) => {
          setSearch(value);
          resetPage();
        }}
        maxLength={100}
        searchLabel={`Search the courses of ${name}`}
        placeholder="Course code or name"
      />
      {shown.length === 0 ? (
        <ListEmptyState
          icon={SearchX}
          message={`No course in ${name} matches “${search.trim()}”.`}
          className="m-0"
        />
      ) : (
        <>
          <TermCourses
            rows={pageItems}
            termName={name}
            canEdit={canEdit}
            onToggle={onToggle}
            search={search}
          />
          <Pagination
            meta={meta}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </>
      )}
    </>
  );
}
