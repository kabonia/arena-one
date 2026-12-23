import "@/lib/zod-config";
import { z } from "zod";
import { count } from "@/lib/format";

export const RULE_TYPES = ["DEFAULT", "LEVEL", "STREAK", "CAMPS", "RECORDS", "ACHIEVEMENTS", "METRICS", "RANDORI", "WEIGHINS", "IPPON", "TOURNAMENT_WIN"] as const;
export type RuleType = (typeof RULE_TYPES)[number];
export const unlockRuleSchema = z.array(z.object({ type: z.enum(RULE_TYPES), value: z.number().int().min(0) }));
export type UnlockRule = z.infer<typeof unlockRuleSchema>;

/** Подтверждённые факты спортсмена. Других источников для разблокировки нет. */
export type Facts = Record<Exclude<RuleType, "DEFAULT">, number>;

/** Все условия правила должны выполниться. Пустое правило не открывается само: его выдаёт тренер. */
export const isUnlocked = (rule: UnlockRule, facts: Facts) =>
  rule.length > 0 && rule.every((r) => r.type === "DEFAULT" || facts[r.type] >= r.value);

export function describeRule(rule: UnlockRule): string {
  if (!rule.length) return "Выдаёт тренер";
  return rule.map(({ type, value }) => {
    switch (type) {
      case "DEFAULT": return "Доступно сразу";
      case "LEVEL": return `Достигни ${value} уровня`;
      case "STREAK": return `Серия активности ${count(value, ["день", "дня", "дней"])} подряд`;
      case "CAMPS": return `Заверши ${count(value, ["сбор", "сбора", "сборов"])}`;
      case "RECORDS": return `Поставь ${count(value, ["личный рекорд", "личных рекорда", "личных рекордов"])}`;
      case "ACHIEVEMENTS": return `Собери ${count(value, ["ачивку", "ачивки", "ачивок"])}`;
      case "METRICS": return `Заполни метрики ${count(value, ["день", "дня", "дней"])}`;
      case "RANDORI": return `Проведи ${count(value, ["раунд", "раунда", "раундов"])} рандори`;
      case "WEIGHINS": return `Пройди ${count(value, ["взвешивание", "взвешивания", "взвешиваний"])}`;
      case "IPPON": return `Выиграй ${count(value, ["схватку", "схватки", "схваток"])} иппоном`;
      case "TOURNAMENT_WIN": return value > 1 ? `Выиграй ${count(value, ["финальный турнир", "финальных турнира", "финальных турниров"])}` : "Выиграй финальный турнир";
    }
  }).join(" и ");
}
