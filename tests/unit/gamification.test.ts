import { describe, expect, it } from "vitest";
import { dateOnly } from "@/lib/dates";
import { ACHIEVEMENTS, xpLabel } from "@/lib/gamification/achievements";
import { MAX_LEVEL, XP } from "@/lib/gamification/config";
import { levelFor, levelProgress, xpForLevel } from "@/lib/gamification/levels";
import { describeRule, isUnlocked, RULE_TYPES, unlockRuleSchema, type Facts } from "@/lib/gamification/rules";
import { computeStreak } from "@/lib/gamification/streak";

const facts = (over: Partial<Facts> = {}): Facts => ({ LEVEL: 1, STREAK: 0, CAMPS: 0, RECORDS: 0, ACHIEVEMENTS: 0, METRICS: 0, RANDORI: 0, WEIGHINS: 0, IPPON: 0, TOURNAMENT_WIN: 0, ...over });

describe("XP и уровни", () => {
  it("начисления заданы в конфиге", () => expect(XP).toEqual({ ATTENDANCE: 20, WEIGH_IN: 10, METRICS_FILLED: 15, PERSONAL_RECORD: 40, CAMP_COMPLETED: 200, TOURNAMENT_WIN: 300 }));
  it.each([[1, 0], [2, 50], [3, 120], [5, 320], [10, 1170]])("уровень %i начинается с %i XP", (level, xp) => { expect(xpForLevel(level)).toBe(xp); expect(levelFor(xp)).toBe(level); if (xp) expect(levelFor(xp - 1)).toBe(level - 1); });
  it("каждый следующий уровень дороже", () => { for (let l = 2; l < MAX_LEVEL; l++) expect(xpForLevel(l + 1) - xpForLevel(l)).toBeGreaterThan(xpForLevel(l) - xpForLevel(l - 1)); });
  it("полоса прогресса", () => expect(levelProgress(80)).toEqual({ level: 2, current: 30, needed: 70, left: 40, isMax: false }));
  it("выше последнего уровня не растёт", () => expect(levelProgress(1_000_000)).toMatchObject({ level: MAX_LEVEL, left: 0, isMax: true }));
});

describe("серия дней", () => {
  const today = dateOnly("2027-06-30");
  it.each([
    ["пусто", [], 0, 0], ["сегодня", ["2027-06-30"], 1, 1], ["вчера и позавчера: сегодня ещё не пропуск", ["2027-06-28", "2027-06-29"], 2, 2], ["позавчера: серия сгорела", ["2027-06-27", "2027-06-28"], 0, 2],
    ["пропуск посередине", ["2027-06-25", "2027-06-26", "2027-06-27", "2027-06-29", "2027-06-30"], 2, 3], ["повторы и порядок не важны", ["2027-06-30", "2027-06-29", "2027-06-30"], 2, 2], ["через границу месяца", ["2027-05-31", "2027-06-01"], 0, 2],
  ])("%s", (_, days, current, best) => expect(computeStreak(days, today)).toEqual({ current, best }));
});

describe("правила разблокировки", () => {
  it("все условия сразу", () => {
    const rule = [{ type: "LEVEL" as const, value: 5 }, { type: "CAMPS" as const, value: 1 }];
    expect(isUnlocked(rule, facts({ LEVEL: 5 }))).toBe(false);
    expect(isUnlocked(rule, facts({ LEVEL: 5, CAMPS: 1 }))).toBe(true);
  });
  it("порог включительно", () => { expect(isUnlocked([{ type: "IPPON", value: 5 }], facts({ IPPON: 5 }))).toBe(true); expect(isUnlocked([{ type: "IPPON", value: 5 }], facts({ IPPON: 4 }))).toBe(false); });
  it("DEFAULT открыт всем, пустое правило не открывается само", () => { expect(isUnlocked([{ type: "DEFAULT", value: 0 }], facts())).toBe(true); expect(isUnlocked([], facts({ LEVEL: 30 }))).toBe(false); });
  it.each([
    [[{ type: "STREAK" as const, value: 3 }], "Серия активности 3 дня подряд"], [[{ type: "LEVEL" as const, value: 4 }, { type: "RECORDS" as const, value: 5 }], "Достигни 4 уровня и Поставь 5 личных рекордов"],
    [[{ type: "TOURNAMENT_WIN" as const, value: 1 }], "Выиграй финальный турнир"], [[{ type: "TOURNAMENT_WIN" as const, value: 3 }], "Выиграй 3 финальных турнира"], [[], "Выдаёт тренер"],
  ])("объясняет словами: %j", (rule, text) => expect(describeRule(rule)).toBe(text));
  it("подпись есть у каждого типа", () => RULE_TYPES.forEach((type) => expect(describeRule([{ type, value: 2 }])).toMatch(/^[А-Я]/)));
});

describe("каталог ачивок", () => {
  it("коды не повторяются, правила разбираются", () => { expect(new Set(ACHIEVEMENTS.map((a) => a.code)).size).toBe(ACHIEVEMENTS.length); ACHIEVEMENTS.forEach((a) => expect(unlockRuleSchema.safeParse(a.unlockRule).success).toBe(true)); });
  it("есть и автоматические, и те, что выдаёт тренер", () => { expect(ACHIEVEMENTS.filter((a) => a.unlockRule.length).length).toBeGreaterThan(10); expect(ACHIEVEMENTS.filter((a) => !a.unlockRule.length).length).toBeGreaterThan(3); });
  it("в истории XP видно, за какую ачивку", () => { expect(xpLabel({ reason: "ACHIEVEMENT", refId: "ippon-1" })).toBe("Ачивка «Иппон!»"); expect(xpLabel({ reason: "ACHIEVEMENT", refId: "нет" })).toBe("Ачивка"); expect(xpLabel({ reason: "ATTENDANCE", refId: "x" })).toBe("Тренировка"); });
});
