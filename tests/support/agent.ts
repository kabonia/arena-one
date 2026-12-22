import { normalize } from "@/lib/agent/normalize";
import type { Extracted, Extraction, Normalized, RuleContext } from "@/lib/agent/types";
import { addDays, dateOnly } from "@/lib/dates";
import { categoriesFor } from "@/lib/judo/weight";

export const TODAY = dateOnly("2027-04-01");
export const START = dateOnly("2027-06-25");

/** Юноша 15 лет, 64 кг: проходит все правила. */
export const normalized = (over: Partial<Normalized> = {}): Normalized => ({
  ...normalize({
    submitterRole: "PARENT", submitterName: "Анна Борцова", submitterPhone: "+79001112233", submitterEmail: "anna@example.test", lastName: "Борцов", firstName: "Артём", birthDate: "2012-03-05", gender: "MALE", city: "Сочи",
    athleteEmail: "artem@example.test", weightKg: 64, weightCategory: "-66", rank: "II", experienceYears: 5, club: "СШОР", emergencyContactName: "Борцов Сергей", emergencyContactPhone: "+79001112234", consentParent: true, consentData: true,
  }, START),
  ...over,
});

export const rules = (over: Partial<Omit<RuleContext, "event">> & { event?: Partial<RuleContext["event"]> } = {}): RuleContext => ({
  today: TODAY, taken: 3, categories: categoriesFor("U18", "MALE"), duplicate: "none", dateConflict: null, foreignAccount: false, ...over,
  event: { id: "event-1", startDate: START, endDate: addDays(START, 9), capacity: 20, ageGroup: null, gender: "ANY", published: true, ...over.event },
});

export const sure = <T>(value: T, confidence = 0.95): Extracted<T> => ({ value, confidence, missing: false });
export const gap = { value: null, confidence: 0, missing: true };
export const extraction = (over: Partial<Extraction> = {}): Extraction => ({ rank: sure("II"), weightKg: sure(64), experienceYears: sure(5), club: sure("СШОР"), city: sure("Сочи"), needsHuman: sure(false), ...over });
