import type { SlotType, Day, PublicationStatus } from "./types";

export const SLOT_TYPE_LABEL: Record<SlotType, string> = {
  LECTURE: "Lecture",
  TUTORIAL: "Tutorial",
  LAB: "Lab",
};

export const DAY_LABEL: Record<Day, string> = {
  SATURDAY: "Saturday",
  SUNDAY: "Sunday",
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
};

export const PUBLICATION_STATUS_LABEL: Record<PublicationStatus, string> = {
  PUBLISHED: "Published",
  UNPUBLISHED: "Unpublished",
};
