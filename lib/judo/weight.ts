import type { AgeGroupCode, Gender } from "@prisma/client";

type Table = Record<AgeGroupCode, Record<Gender, number[]>>;

/** Верхние границы категорий. Последняя дублируется абсолютной «+N». */
export const WEIGHT_LIMITS: Table = {
  U13: { MALE: [30, 34, 38, 42, 46, 50, 55], FEMALE: [28, 32, 36, 40, 44, 48, 52] },
  U15: { MALE: [38, 42, 46, 50, 55, 60, 66], FEMALE: [36, 40, 44, 48, 52, 57, 63] },
  U18: { MALE: [55, 60, 66, 73, 81, 90], FEMALE: [40, 44, 48, 52, 57, 63, 70] },
};

export type Category = { label: string; minKg: number; maxKg: number | null };
export const WEIGHT_TOLERANCE_KG = 3;

export function categoriesFor(group: AgeGroupCode, gender: Gender): Category[] {
  const limits = WEIGHT_LIMITS[group][gender];
  const top = limits[limits.length - 1]!;
  return [
    ...limits.map((max, i) => ({ label: `-${max}`, minKg: i ? limits[i - 1]! : 0, maxKg: max })),
    { label: `+${top}`, minKg: top, maxKg: null },
  ];
}

/** Подсказка по введённому весу: минимальная категория, в которую спортсмен проходит. */
export const suggestCategory = <T extends { minKg: number; maxKg: number | null }>(weight: number, list: T[]): T | undefined =>
  list.find((c) => c.maxKg !== null && weight <= c.maxKg) ?? list.find((c) => c.maxKg === null);

export const fitsCategory = (weight: number, c: { minKg: number; maxKg: number | null }, tolerance = WEIGHT_TOLERANCE_KG) =>
  weight >= c.minKg - tolerance && (c.maxKg === null || weight <= c.maxKg + tolerance);
