const DAY = 86_400_000;
const moscow = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Moscow", year: "numeric", month: "2-digit", day: "2-digit" });

/** ISO-дата по московскому времени: 2027-06-21 */
export const isoDay = (d: Date) => moscow.format(d);
/** Полночь UTC для колонок @db.Date */
export const dateOnly = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
export const today = (now = new Date()) => dateOnly(isoDay(now));
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
export const daysBetween = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / DAY);

/** Полных лет на дату. Обе даты календарные (UTC-полночь). */
export function ageOn(birth: Date, on: Date): number {
  const years = on.getUTCFullYear() - birth.getUTCFullYear();
  const before = on.getUTCMonth() < birth.getUTCMonth() || (on.getUTCMonth() === birth.getUTCMonth() && on.getUTCDate() < birth.getUTCDate());
  return before ? years - 1 : years;
}
export const rangesOverlap = (aFrom: Date, aTo: Date, bFrom: Date, bTo: Date) => aFrom <= bTo && bFrom <= aTo;
