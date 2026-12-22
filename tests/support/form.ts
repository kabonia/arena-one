import { isoDay } from "@/lib/dates";
import { birthFor } from "@/tests/support/birth";
import { unique, uniquePhone } from "@/tests/support/unique";

/** Заполненная форма, которую агент подтверждает сам. */
export function form(over: Record<string, unknown> = {}) {
  const key = unique();
  return {
    submitterRole: "PARENT", submitterName: "Анна Борцова", submitterPhone: uniquePhone(), submitterEmail: `parent-${key}@example.test`,
    lastName: "Борцов", firstName: "Артём", birthDate: isoDay(birthFor(15)), gender: "MALE", city: "Сочи", athleteEmail: `athlete-${key}@example.test`, weightKg: 64, weightCategory: "-66", rank: "II", experienceYears: 5, club: "СШОР по дзюдо",
    emergencyContactName: "Борцов Сергей", emergencyContactPhone: uniquePhone(), consentParent: true, consentData: true, ...over,
  };
}
