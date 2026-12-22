import { describe, expect, it } from "vitest";
import { dateOnly, isoDay } from "@/lib/dates";
import { AGE_GROUP_CODES, AGE_GROUPS, AGE_RANGE, ageGroupOn, isAdultToday } from "@/lib/judo/age-groups";
import { isBetter, METRIC_TYPES, METRICS, RECORD_METRICS } from "@/lib/judo/metrics";
import { generateProgram } from "@/lib/judo/program";
import { parseRank, RANK_LABELS, RANKS } from "@/lib/judo/ranks";
import { categoriesFor, fitsCategory, suggestCategory } from "@/lib/judo/weight";
import { birthFor } from "@/tests/support/birth";

const START = dateOnly("2027-06-25");

describe("возрастные группы", () => {
  it.each([[12, null], [13, "U15"], [14, "U15"], [15, "U18"], [17, "U18"], [18, "U21"], [19, null]])("%i лет: %s", (age, group) => expect(ageGroupOn(birthFor(age, START), START)).toBe(group));
  it("группы идут подряд и закрывают весь диапазон", () => {
    expect(AGE_GROUPS[AGE_GROUP_CODES[0]].min).toBe(AGE_RANGE.min);
    expect(AGE_GROUPS[AGE_GROUP_CODES.at(-1)!].max).toBe(AGE_RANGE.max);
    AGE_GROUP_CODES.slice(1).forEach((code, i) => expect(AGE_GROUPS[code].min).toBe(AGE_GROUPS[AGE_GROUP_CODES[i]!].max + 1));
  });
  it.each([[17, false], [18, true]])("в %i лет согласие даёт сам: %s", (age, adult) => expect(isAdultToday(isoDay(birthFor(age)))).toBe(adult));
  it("пустая дата не делает взрослым", () => expect(isAdultToday("")).toBe(false));
});

describe("весовые категории", () => {
  const male = categoriesFor("U18", "MALE");
  it("без разрывов, последняя без верхней границы", () => {
    male.slice(1).forEach((c, i) => expect(c.minKg).toBe(male[i]!.maxKg));
    expect(male.at(-1)).toEqual({ label: "+90", minKg: 90, maxKg: null });
  });
  it.each([[54, "-55"], [55, "-55"], [55.1, "-60"], [90, "-90"], [90.1, "+90"]])("%d кг: %s", (weight, label) => expect(suggestCategory(weight, male)?.label).toBe(label));
  it.each([[63, true], [57, true], [56.9, false], [69, true], [69.1, false]])("%d кг в категории -66 с допуском 3 кг: %s", (weight, fits) => expect(fitsCategory(weight, male.find((c) => c.label === "-66")!)).toBe(fits));
});

describe("разряды", () => {
  it.each([["2 юношеский", "YOUTH_II"], ["II юн.", "YOUTH_II"], ["3-й юн", "YOUTH_III"], ["первый взрослый", "I"], ["2", "II"], ["кмс", "KMS"], ["Кандидат в мастера спорта", "KMS"], ["мастер спорта", "MS"], ["б/р", "NONE"], ["без разряда", "NONE"], ["YOUTH_I", "YOUTH_I"]])("%s → %s", (raw, rank) => expect(parseRank(raw)).toBe(rank));
  it.each(["", "чёрный пояс", "4 разряд", "второй год хожу", "UNSURE"])("не угадывает: %s", (raw) => expect(parseRank(raw)).toBeUndefined());
  it("подпись каждого разряда распознаётся обратно", () => RANKS.forEach((r) => expect(parseRank(RANK_LABELS[r])).toBe(r)));
});

describe("показатели", () => {
  it("рекорд считается только там, где понятно, что лучше", () => expect(RECORD_METRICS).toEqual(["RESTING_PULSE", "UCHIKOMI", "NEWAZA_HOLD", "GRIP"]));
  it("пульс лучше ниже, хват лучше выше, вес не рекорд", () => {
    expect(isBetter("RESTING_PULSE", 58, 60)).toBe(true);
    expect(isBetter("GRIP", 40, 41)).toBe(false);
    expect(isBetter("WEIGHT", 70, 60)).toBe(false);
  });
  it("равный результат не рекорд", () => expect(isBetter("GRIP", 40, 40)).toBe(false));
  it("границы ввода заданы у всех", () => METRIC_TYPES.forEach((t) => expect(METRICS[t].min).toBeLessThan(METRICS[t].max)));
});

describe("программа", () => {
  const camp = generateProgram("CAMP", 10);
  const day = (n: number) => camp.filter((i) => i.dayNumber === n);
  it("есть на каждый день и идёт по времени", () => {
    for (let n = 1; n <= 10; n++) { const times = day(n).map((i) => i.timeStart); expect(times.length).toBeGreaterThan(3); expect(times).toEqual([...times].sort()); }
  });
  it("питание трёхразовое", () => expect(day(3).filter((i) => i.kind === "MEAL")).toHaveLength(3));
  it("каждый четвёртый день разгрузочный", () => expect(day(4).map((i) => i.kind)).toContain("BANYA"));
  it("сбор завершается турниром", () => expect(day(10).map((i) => i.kind)).toContain("TOURNAMENT"));
  it("у семинара турнира и питания нет", () => expect(generateProgram("SEMINAR", 2).some((i) => i.kind === "MEAL" || i.kind === "TOURNAMENT")).toBe(false));
});
