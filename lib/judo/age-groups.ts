import type { AgeGroupCode } from "@prisma/client";
import { ageOn, dateOnly, today } from "@/lib/dates";

export const AGE_GROUPS: Record<AgeGroupCode, { min: number; max: number; label: string }> = {
  U15: { min: 13, max: 14, label: "U15 · 13–14 лет" },
  U18: { min: 15, max: 17, label: "U18 · 15–17 лет" },
  U21: { min: 18, max: 18, label: "U21 · 18 лет" },
};
export const AGE_RANGE = { min: 13, max: 18 };
export const AGE_RANGE_TEXT = `${AGE_RANGE.min}–${AGE_RANGE.max} лет`;
export const ADULT_AGE = 18;
export const AGE_GROUP_CODES = ["U15", "U18", "U21"] as const satisfies readonly AgeGroupCode[];

/** Группа по возрасту на дату старта. null: вне AGE_RANGE. */
export function ageGroupOn(birth: Date, on: Date): AgeGroupCode | null {
  const age = ageOn(birth, on);
  return AGE_GROUP_CODES.find((c) => age >= AGE_GROUPS[c].min && age <= AGE_GROUPS[c].max) ?? null;
}

/** Согласие важно на сегодня, а не на дату старта: до 18 лет его даёт родитель. */
export const isAdultToday = (birthIso: string) => !Number.isNaN(Date.parse(birthIso)) && ageOn(dateOnly(birthIso), today()) >= ADULT_AGE;
