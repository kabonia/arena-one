import { LEVEL_CURVE, MAX_LEVEL } from "@/lib/gamification/config";

/** Сколько всего XP нужно для уровня. Шаг между уровнями растёт. */
export const xpForLevel = (level: number) => {
  const n = level - 1;
  return LEVEL_CURVE.linear * n + LEVEL_CURVE.quadratic * n * n;
};

export function levelFor(xp: number): number {
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level++;
  return level;
}

export function levelProgress(xp: number) {
  const level = levelFor(xp);
  const from = xpForLevel(level);
  const to = level === MAX_LEVEL ? from : xpForLevel(level + 1);
  return { level, current: xp - from, needed: to - from, left: Math.max(0, to - xp), isMax: level === MAX_LEVEL };
}
