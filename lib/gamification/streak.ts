import { addDays, dateOnly, daysBetween } from "@/lib/dates";

/** Текущая и лучшая серия. Сегодняшний пропуск серию не рвёт до конца дня. */
export function computeStreak(isoDays: string[], todayDate: Date): { current: number; best: number } {
  const days = [...new Set(isoDays)].sort().map(dateOnly);
  let run = 0;
  let best = 0;
  let prev: Date | null = null;
  for (const d of days) {
    run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  const alive = prev !== null && prev >= addDays(todayDate, -1);
  return { current: alive ? run : 0, best };
}
