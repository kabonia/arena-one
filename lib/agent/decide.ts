import { EXTRACTED_FIELDS, type Decision, type Extraction, type Normalized, type RuleReport } from "@/lib/agent/types";
import { RANK_LABELS } from "@/lib/judo/ranks";

const LABELS = { rank: "разряд", weightKg: "вес", experienceYears: "стаж", club: "клуб", city: "город" } as const;
const num = (n: number) => n.toFixed(2).replace(".", ",");
const same = (a: unknown, b: unknown) => (typeof a === "string" && typeof b === "string" ? a.toLowerCase().replace(/[^\p{L}\d]/gu, "") === b.toLowerCase().replace(/[^\p{L}\d]/gu, "") : a === b);

/**
 * Правила сильнее модели. Модель может только притормозить заявку:
 * найти расхождение, низкую уверенность или вопрос человеку. Подтвердить вопреки правилам она не может.
 */
export function decide(n: Normalized, rules: RuleReport, extraction: Extraction, threshold: number): Decision {
  const rejects = rules.issues.filter((i) => i.level === "reject").map((i) => i.message);
  if (rejects.length) return { decision: "AUTO_REJECT", confidence: 1, reasons: rejects };

  const reasons = rules.issues.map((i) => i.message);
  let confidence = 1;
  for (const field of EXTRACTED_FIELDS) {
    const got = extraction[field];
    if (got.missing) {
      if (field === "rank" && n.rankUnsure) { reasons.push("Разряд не указан, и в комментарии его нет"); confidence = 0; }
      continue;
    }
    confidence = Math.min(confidence, got.confidence);
    if (got.confidence < threshold) reasons.push(`Низкая уверенность (${num(got.confidence)}): ${LABELS[field]}`);
    else if (n[field] !== null && !same(n[field], got.value)) reasons.push(`Расхождение: ${LABELS[field]} в форме и в тексте отличается`);
    else if (field === "rank" && n.rankUnsure && got.value) reasons.push(`Разряд взят из комментария: ${RANK_LABELS[got.value as keyof typeof RANK_LABELS]}`);
  }
  if (extraction.needsHuman.value) reasons.push("В комментарии вопрос или просьба, нужен ответ человека");

  const informational = (r: string) => r.startsWith("Разряд взят из комментария");
  if (reasons.some((r) => !informational(r))) return { decision: "NEEDS_REVIEW", confidence, reasons };
  if (rules.full) return { decision: "AUTO_WAITLIST", confidence, reasons: [...reasons, "Свободных мест нет"] };
  return { decision: "AUTO_CONFIRM", confidence, reasons: [...reasons, "Все проверки пройдены", `Уверенность ${num(confidence)}, порог ${num(threshold)}`] };
}
