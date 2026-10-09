/**
 * Enumerations that mirror the backend's models/enums and are used by more
 * than one feature (terms and the course catalogue), so they live here
 * instead of in either feature.
 */

export type Season = "WINTER" | "SPRING" | "SUMMER";

export const SEASONS: readonly Season[] = ["WINTER", "SPRING", "SUMMER"];

export const SEASON_LABEL: Record<Season, string> = {
  WINTER: "Winter",
  SPRING: "Spring",
  SUMMER: "Summer",
};

export type Major = "CS" | "DMET";

export const MAJORS: readonly Major[] = ["CS", "DMET"];

export const MAJOR_LABEL: Record<Major, string> = {
  CS: "Computer Science",
  DMET: "Digital Media Engineering & Technology",
};
