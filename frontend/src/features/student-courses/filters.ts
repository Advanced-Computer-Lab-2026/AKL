import type { RegisteredCourse } from "./api";

/** Courses whose code or name contains every word of the search. */
export function filterRegisteredCourses(
  courses: readonly RegisteredCourse[],
  searchTerm: string,
) {
  const words = searchTerm.toLocaleLowerCase().split(/\s+/).filter(Boolean);

  return courses.filter((course) => {
    const text = `${course.courseCode} ${course.name}`.toLocaleLowerCase();
    return words.every((word) => text.includes(word));
  });
}
