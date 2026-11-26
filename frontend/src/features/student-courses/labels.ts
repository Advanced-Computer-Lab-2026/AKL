/** "SUNDAY" -> "Sunday" */
export function formatDay(day: string) {
  return day.charAt(0) + day.slice(1).toLowerCase();
}

/** "08:15", "09:45" -> "8:15 am - 9:45 am" */
export { formatClockRange as formatTimeRange } from "@/lib/dateTime";

export function formatCreditHours(creditHours: number) {
  return `${creditHours} credit ${creditHours === 1 ? "hour" : "hours"}`;
}
