import type { Extraction, Usage } from "@/lib/agent/types";

/** В модель уходят только эти поля. ФИО, дата рождения, телефон и почта сюда не попадают. */
export type ExtractInput = { rank: string; rankUnsure: boolean; weightKg: number | null; experienceYears: number | null; club: string | null; city: string | null; comment: string | null };
export type SummaryKind = "ATHLETE_SUMMARY" | "EVENT_DRAFT";
export type SummaryInput = { kind: SummaryKind; facts: string[] };

export interface AiProvider {
  readonly model: string;
  extract(input: ExtractInput, signal: AbortSignal): Promise<{ data: Extraction; usage: Usage }>;
  summarize(input: SummaryInput, signal: AbortSignal): Promise<{ text: string; usage: Usage }>;
}
