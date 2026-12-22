import type { Rank } from "@prisma/client";

export const RANK_LABELS: Record<Rank, string> = {
  NONE: "б/р", YOUTH_III: "III юн.", YOUTH_II: "II юн.", YOUTH_I: "I юн.", III: "III", II: "II", I: "I", KMS: "КМС", MS: "МС",
};
export const RANKS = Object.keys(RANK_LABELS) as Rank[];

const ROMAN: Record<string, string> = { "1": "I", "2": "II", "3": "III", I: "I", II: "II", III: "III", ПЕРВЫЙ: "I", ВТОРОЙ: "II", ТРЕТИЙ: "III" };

/** «2 юношеский», «II юн», «кмс» → код. undefined: распознать нельзя, гадать не будем. */
export function parseRank(raw: string): Rank | undefined {
  const s = raw.toUpperCase().replace(/І/g, "I").replace(/[.,/]/g, " ").replace(/\s+/g, " ").trim();
  if (!s) return undefined;
  if ((RANKS as string[]).includes(s)) return s as Rank;
  if (/^(Б Р|БЕЗ РАЗРЯДА|НЕТ|НЕТ РАЗРЯДА)$/.test(s)) return "NONE";
  if (/\bKMS\b|(^| )КМС( |$)|КАНДИДАТ В МАСТЕРА/.test(s)) return "KMS";
  if (/^МС$|^МАСТЕР СПОРТА$/.test(s)) return "MS";
  const m = s.match(/^(III|II|I|[123]|ПЕРВЫЙ|ВТОРОЙ|ТРЕТИЙ)(?:-?(?:Й|ЫЙ|ИЙ))?(?: (.*))?$/);
  if (!m) return undefined;
  const grade = ROMAN[m[1]!]!;
  const rest = m[2] ?? "";
  if (/^ЮН/.test(rest)) return `YOUTH_${grade}` as Rank;
  return /^(|РАЗРЯД|ВЗРОСЛЫЙ|ВЗРОСЛЫЙ РАЗРЯД|ВЗР|СПОРТИВНЫЙ|СПОРТИВНЫЙ РАЗРЯД)$/.test(rest) ? (grade as Rank) : undefined;
}
