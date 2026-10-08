import * as React from "react";

import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

import { fetchCourseDetails, type CourseDetails } from "../api";

export type CourseDetailsState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: CourseDetails };

const FALLBACK_MESSAGE =
  "Couldn't load this course's lecture, tutorial and lab. Try again.";

/**
 * Loads a course's assigned slots the first time it is opened and keeps the
 * result, so opening the same course again is instant. The cache lives as
 * long as the component using this hook (the Courses table).
 */
export function useCourseDetails(courseId: string | null) {
  const { token } = useAuth();
  const [cache, setCache] = React.useState<Record<string, CourseDetails>>({});
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const isCached = courseId !== null && courseId in cache;
  const hasError = courseId !== null && courseId in errors;

  React.useEffect(() => {
    if (!courseId || !token || isCached || hasError) return undefined;

    let isCancelled = false;
    fetchCourseDetails(token, courseId)
      .then((data) => {
        if (!isCancelled)
          setCache((current) => ({ ...current, [courseId]: data }));
      })
      .catch((error: unknown) => {
        if (isCancelled) return;
        const message =
          error instanceof ApiError ? error.message : FALLBACK_MESSAGE;
        setErrors((current) => ({ ...current, [courseId]: message }));
      });

    return () => {
      isCancelled = true;
    };
  }, [courseId, token, isCached, hasError]);

  const retry = () => {
    if (!courseId) return;
    setErrors((current) => {
      const next = { ...current };
      delete next[courseId];
      return next;
    });
  };

  let state: CourseDetailsState;
  if (!courseId) state = { status: "idle" };
  else if (isCached) state = { status: "ready", data: cache[courseId] };
  else if (hasError) state = { status: "error", message: errors[courseId] };
  else state = { status: "loading" };

  return { state, retry };
}
