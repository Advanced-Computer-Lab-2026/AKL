const DAY_MS = 86_400_000;

/** The calendar day of a moment, as a UTC midnight, so days subtract exactly. */
const localDay = (date: Date) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());

/** Term dates are stored as midnight UTC of the day they mean. */
const storedDay = (value: string) =>
  Date.parse(`${value.slice(0, 10)}T00:00:00Z`);

export function isTeachingDay(
  teachingStart: string,
  teachingEnd: string,
  date: Date,
) {
  const day = localDay(date);
  return day >= storedDay(teachingStart) && day <= storedDay(teachingEnd);
}

/** Which week of teaching `now` is in; null outside the teaching period. */
export function teachingWeek(
  teachingStart: string,
  teachingEnd: string,
  now: Date = new Date(),
) {
  if (!isTeachingDay(teachingStart, teachingEnd, now)) return null;
  const start = storedDay(teachingStart);
  const weekOf = (day: number) => Math.floor((day - start) / DAY_MS / 7) + 1;
  return {
    week: weekOf(localDay(now)),
    total: weekOf(storedDay(teachingEnd)),
  };
}
