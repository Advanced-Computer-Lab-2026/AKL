import type { Day, ScheduleSession, ScheduleView } from "./types";

const session = (
  courseCode: string,
  courseName: string,
  type: ScheduleSession["type"],
  day: Day,
  startTime: string,
  endTime: string,
  room: string,
): ScheduleSession => ({
  courseCode,
  courseName,
  type,
  groupNumber: 1,
  day,
  startTime,
  endTime,
  room,
});

const CS = ["CSEN 301", "Data Structures"] as const;
const MA = ["MATH 203", "Linear Algebra"] as const;
const EN = ["DMET 301", "Academic Writing"] as const;
const PH = ["PHYS 201", "Physics II"] as const;

/** Temporary data for building the UI without a seeded backend. */
export const MOCK_SCHEDULE: ScheduleView = {
  id: "mock",
  student: { id: "mock", fullName: "Mock Student" },
  workflowStatus: "SCHEDULE_ASSIGNED",
  groupNumber: 1,
  courses: [CS, MA, EN, PH].map(([code], i) => ({
    course: { id: String(i), code, name: "" },
  })),
  week: {
    SATURDAY: [
      session(...CS, "LECTURE", "SATURDAY", "08:30", "10:00", "C3.101"),
    ],
    SUNDAY: [
      session(...MA, "LECTURE", "SUNDAY", "10:00", "11:30", "H12"),
      session(...PH, "LAB", "SUNDAY", "12:00", "14:00", "Lab 3"),
    ],
    MONDAY: [
      session(...CS, "TUTORIAL", "MONDAY", "09:00", "10:00", "C5.204"),
      session(...EN, "LECTURE", "MONDAY", "13:00", "14:30", "D4.102"),
    ],
    TUESDAY: [session(...PH, "LECTURE", "TUESDAY", "08:30", "10:00", "H8")],
    WEDNESDAY: [
      session(...MA, "TUTORIAL", "WEDNESDAY", "11:00", "12:00", "C6.110"),
    ],
    THURSDAY: [],
  },
  daysOff: ["THURSDAY"],
};
