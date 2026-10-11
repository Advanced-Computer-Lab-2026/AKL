import type { Major } from "@/lib/academic-enums";
import type { CatalogueCourse } from "@/features/course-catalogue/types";
import type { AcademicTerm } from "@/features/academic-terms/types";

export type PublicationStatus = "PUBLISHED" | "UNPUBLISHED";
export type SlotType = "LECTURE" | "TUTORIAL" | "LAB";
export type Day = "SATURDAY" | "SUNDAY" | "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY";

export interface InstructorRef {
  id: string;
  fullName: string;
  email?: string;
  isActive?: boolean;
}

export interface EligibleGroup {
  major: Major;
  semester: number;
}

export interface CourseOffering {
  id: string;
  course: CatalogueCourse;
  term: AcademicTerm;
  instructors: InstructorRef[];
  eligibleGroups: EligibleGroup[];
  publicationStatus: PublicationStatus;
  slots?: SlotGroup[];
}

export interface CourseOfferingInput {
  course: string;
  term: string;
  instructors: string[];
  eligibleGroups: EligibleGroup[];
  publicationStatus?: PublicationStatus;
}

export interface SlotGroup {
  id: string;
  offering: string;
  term: string;
  type: SlotType;
  groupNumber: number;
  day: Day;
  startTime: string;
  endTime: string;
  room: string;
  maxCapacity: number;
  assignedCount: number;
  remainingCapacity: number;
}

export interface SlotGroupInput {
  type: SlotType;
  groupNumber?: number;
  day: Day;
  startTime: string;
  endTime: string;
  room: string;
  maxCapacity: number;
}
