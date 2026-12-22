import { describe, expect, it } from "vitest";
import type { Normalized, RuleContext } from "@/lib/agent/types";
import { validate } from "@/lib/agent/validate";
import { categoriesFor } from "@/lib/judo/weight";
import { normalized, rules, START, TODAY } from "@/tests/support/agent";

const issues = (n: Partial<Normalized> = {}, ctx: Parameters<typeof rules>[0] = {}) => validate(normalized(n), rules(ctx)).issues;
const codes = (n: Partial<Normalized> = {}, ctx: Parameters<typeof rules>[0] = {}) => issues(n, ctx).map((i) => `${i.level}:${i.code}`);

describe("правила", () => {
  it("чистая заявка проходит без замечаний", () => expect(validate(normalized(), rules())).toEqual({ issues: [], full: false }));

  it.each<[string, Partial<Normalized>, Parameters<typeof rules>[0], string]>([
    ["нет согласия родителя", { consentParent: false }, {}, "reject:consent-parent"],
    ["нет согласия на данные", { consentData: false }, {}, "reject:consent-data"],
    ["мероприятие снято", {}, { event: { published: false } }, "reject:closed"],
    ["мероприятие началось сегодня", {}, { event: { startDate: TODAY } }, "reject:started"],
    ["младше диапазона", { age: 12, ageGroup: null }, {}, "reject:age"],
    ["старше диапазона", { age: 19, ageGroup: null }, {}, "reject:age"],
    ["чужая возрастная группа", {}, { event: { ageGroup: "U15" } }, "reject:age-group"],
    ["юноша на сборе для девушек", {}, { event: { gender: "FEMALE" } }, "reject:gender"],
    ["девушка на сборе для юношей", { gender: "FEMALE", weightCategory: "-70" }, { event: { gender: "MALE" }, categories: categoriesFor("U18", "FEMALE") }, "reject:gender"],
    ["уже записан", {}, { duplicate: "booking" }, "reject:duplicate"],
    ["вес не подходит к категории", { weightKg: 71 }, {}, "review:category"],
    ["категории нет в группе", { weightCategory: "-38" }, {}, "review:category-unknown"],
    ["разряд не распознан", { rank: null }, {}, "review:rank"],
    ["стаж больше возраста", { experienceYears: 14 }, {}, "review:experience"],
    ["похожая заявка уже есть", {}, { duplicate: "active-application" }, "review:duplicate"],
    ["чужой кабинет", {}, { foreignAccount: true }, "review:account"],
    ["даты пересекаются", {}, { dateConflict: "Летний сбор" }, "review:dates"],
  ])("%s", (_, n, ctx, expected) => expect(codes(n, ctx)).toEqual([expected]));

  it("называет, чего не хватает", () => {
    const [issue] = issues({ athleteEmail: null, club: null, emergencyContactPhone: null });
    expect(issue).toEqual({ level: "review", code: "missing", message: "Не заполнено или не распознано: email спортсмена, клуб, телефон экстренного контакта" });
  });
  it("вес в пределах 3 кг от категории допустим", () => expect(codes({ weightKg: 69 })).toEqual([]));
  it("подсказывает ближайшую категорию", () => expect(issues({ weightKg: 71 })[0]!.message).toContain("ближайшая -73"));
  it("«не уверен» в разряде не ошибка: его ищет агент", () => expect(codes({ rank: null, rankUnsure: true })).toEqual([]));
  it("без возраста не судит о группе", () => expect(codes({ birthDate: null, age: null, ageGroup: null }, { event: { ageGroup: "U15" } })).toEqual(["review:missing"]));
  it("собирает все причины сразу", () => expect(codes({ consentParent: false, rank: null }, { event: { gender: "FEMALE" } })).toEqual(["reject:consent-parent", "reject:gender", "review:rank"]));
  it.each([[19, false], [20, true], [21, true]])("занято %i из 20: мест нет %s", (taken, full) => expect(validate(normalized(), rules({ taken } satisfies Partial<RuleContext>)).full).toBe(full));
  it("старт завтра ещё принимаем", () => expect(codes({}, { event: { startDate: START }, today: new Date(START.getTime() - 86_400_000) })).toEqual([]));
});
