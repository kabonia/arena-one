import type { AgentDecision, AgeGroupCode, Gender, Rank } from "@prisma/client";

/** Детерминированная нормализация формы. null: значение пустое или не разобралось. */
export type Normalized = {
  submitterRole: "PARENT" | "COACH" | "SELF";
  submitter: { firstName: string; lastName: string; phone: string | null; email: string | null };
  lastName: string; firstName: string; middleName: string | null; latinName: string;
  birthDate: string | null; gender: Gender | null; ageGroup: AgeGroupCode | null; age: number | null;
  city: string | null; athleteEmail: string | null; weightKg: number | null; weightCategory: string | null; rank: Rank | null; rankUnsure: boolean;
  experienceYears: number | null; club: string | null; emergencyContactName: string | null; emergencyContactPhone: string | null; comment: string | null;
  consentParent: boolean; consentData: boolean;
};

export type Extracted<T> = { value: T | null; confidence: number; missing: boolean };
export type Extraction = {
  rank: Extracted<Rank>; weightKg: Extracted<number>; experienceYears: Extracted<number>; club: Extracted<string>; city: Extracted<string>;
  /** В тексте есть вопрос или просьба, на которую должен ответить человек */
  needsHuman: Extracted<boolean>;
};
export const EXTRACTED_FIELDS = ["rank", "weightKg", "experienceYears", "club", "city"] as const;

export type Usage = { model: string; tokensIn: number; tokensOut: number; costUsd: number };
export const NO_USAGE: Usage = { model: "none", tokensIn: 0, tokensOut: 0, costUsd: 0 };

/** reject: отказ по правилу. review: нужен человек. */
export type RuleIssue = { level: "reject" | "review"; code: string; message: string };
export type RuleContext = {
  today: Date;
  event: { id: string; startDate: Date; endDate: Date; capacity: number; ageGroup: AgeGroupCode | null; gender: "MALE" | "FEMALE" | "ANY"; published: boolean };
  taken: number;
  categories: { label: string; minKg: number; maxKg: number | null }[];
  duplicate: "none" | "active-application" | "booking";
  dateConflict: string | null;
  /** Email уже занят, а заявку подал не сам владелец, не его родитель и не тренер */
  foreignAccount: boolean;
};
export type RuleReport = { issues: RuleIssue[]; full: boolean };
export type Decision = { decision: AgentDecision; confidence: number; reasons: string[] };
