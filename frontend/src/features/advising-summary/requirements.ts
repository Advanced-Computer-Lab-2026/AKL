import type { RequirementItem } from "./components/RequirementList";
import type { BachelorProject } from "./types";

/** What is left first (crosses), then what is done (ticks). Codes only, no course names. */
export function requirementItems(project: BachelorProject): RequirementItem[] {
  const english = project.english.map((course) => ({
    code: course.code,
    name: null,
    isComplete: course.isComplete,
    note: course.isMissingFromCatalogue ? "not in the catalogue" : undefined,
  }));
  return [
    ...project.failedCourses.map((course) => ({
      code: course.code,
      name: null,
      isComplete: false,
      note: "failed",
    })),
    ...project.notCompletedCourses.map((course) => ({
      code: course.code,
      name: null,
      isComplete: false,
    })),
    ...english.filter((course) => !course.isComplete),
    ...english.filter((course) => course.isComplete),
  ];
}
