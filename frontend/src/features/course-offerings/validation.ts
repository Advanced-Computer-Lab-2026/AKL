import { z } from "zod";

export const eligibleGroupSchema = z.object({
  major: z.string().min(1, "Major is required"),
  semester: z.number().min(1).max(10),
});

export const courseOfferingInputSchema = z.object({
  course: z.string().min(1, "Course is required"),
  term: z.string().min(1, "Term is required"),
  instructors: z.array(z.string()),
  eligibleGroups: z.array(eligibleGroupSchema),
  publicationStatus: z.enum(["PUBLISHED", "UNPUBLISHED"]).optional(),
});

export const slotGroupInputSchema = z.object({
  type: z.enum(["LECTURE", "TUTORIAL", "LAB"]),
  groupNumber: z.coerce.number().min(1, "Group number must be at least 1"),
  day: z.enum(["SATURDAY", "SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY"]),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Format must be HH:mm"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Format must be HH:mm"),
  room: z.string().min(1, "Room is required"),
  maxCapacity: z.coerce.number().min(1, "Max capacity must be at least 1"),
}).refine(
  (data) => {
    return data.startTime < data.endTime;
  },
  {
    message: "Start time must be before end time",
    path: ["endTime"],
  }
);
