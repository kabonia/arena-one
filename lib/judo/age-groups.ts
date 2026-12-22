import type { AgeGroupCode } from "@prisma/client";
import { ageOn } from "@/lib/dates";

export const AGE_GROUPS: Record<AgeGroupCode, { min: number; max: number; label: string }> = {
  U13: { min: 11, max: 12, label: "U13 · 11–12 лет" },
  U15: { min: 13, max: 14, label: "U15 · 13–14 лет" },
  U18: { min: 15, max: 17, label: "U18 · 15–17 лет" },
};
export const AGE_GROUP_CODES = ["U13", "U15", "U18"] as const satisfies readonly AgeGroupCode[];

/** Группа по возрасту на дату старта. null: вне диапазона 11–17. */
export function ageGroupOn(birth: Date, on: Date): AgeGroupCode | null {
  const age = ageOn(birth, on);
  return AGE_GROUP_CODES.find((c) => age >= AGE_GROUPS[c].min && age <= AGE_GROUPS[c].max) ?? null;
}
