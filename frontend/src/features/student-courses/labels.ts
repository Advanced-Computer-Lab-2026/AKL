/** "SUNDAY" -> "Sunday" */
export function formatDay(day: string) {
  return day.charAt(0) + day.slice(1).toLowerCase();
}

/** "08:15", "09:45" -> "08:15 – 09:45" */
export function formatTimeRange(startTime: string, endTime: string) {
  return `${startTime} – ${endTime}`;
}

export function formatCreditHours(creditHours: number) {
  return `${creditHours} credit ${creditHours === 1 ? "hour" : "hours"}`;
}
