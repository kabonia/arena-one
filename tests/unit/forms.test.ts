import { describe, expect, it } from "vitest";
import { z } from "zod";
import * as content from "@/lib/admin/content";
import { blocksFromForm, categorySchema } from "@/lib/admin/content";
import * as events from "@/lib/admin/events";
import { bulkSchema, eventSchema, programSchema } from "@/lib/admin/events";
import * as users from "@/lib/admin/users";
import { agentSettingsSchema } from "@/lib/agent/settings";
import * as summary from "@/lib/agent/summary";
import { inventsNumbers, periodSchema } from "@/lib/agent/summary";
import { applicationFormSchema, MIN_FILL_MS, submitSchema } from "@/lib/applications/schema";
import { reviewSchema } from "@/lib/applications/review";
import * as account from "@/lib/auth/account";
import { athleteOnboardingSchema, coachOnboardingSchema, registerSchema, setPasswordSchema } from "@/lib/auth/account";
import * as coach from "@/lib/coach/service";
import { metricsSchema } from "@/lib/coach/service";
import { blocksSchema } from "@/lib/content/schema";
import { activeFilters, eventFilterSchema } from "@/lib/events/schema";
import * as merch from "@/lib/merch/service";
import { preorderSchema, productSchema } from "@/lib/merch/service";
import { parseInput } from "@/lib/validation";

const fieldsOf = (schema: z.ZodType, raw: unknown) => { const r = parseInput(schema, raw); return r.ok ? {} : r.error.fields ?? {}; };
const APPLICATION = {
  submitterRole: "PARENT", submitterName: "Анна Борцова", submitterPhone: "+7 900 111-22-33", submitterEmail: "anna@example.test", lastName: "Борцов", firstName: "Артём", birthDate: "2012-03-05", gender: "MALE", city: "Сочи", athleteEmail: "artem@example.test",
  weightKg: "64", weightCategory: "-66", rank: "II", experienceYears: "5", club: "СШОР", emergencyContactName: "Борцов Сергей", emergencyContactPhone: "89001112234", consentParent: true, consentData: true,
};

describe("заявка", () => {
  it("заполненная форма проходит, числа приводятся", () => expect(parseInput(applicationFormSchema, APPLICATION)).toMatchObject({ ok: true, data: { weightKg: 64, experienceYears: 5 } }));
  it("пустая форма: ошибка у каждого обязательного поля", () => expect(Object.keys(fieldsOf(applicationFormSchema, {})).sort()).toEqual(Object.keys(APPLICATION).sort()));
  it.each([
    [{ consentParent: false }, "consentParent"], [{ consentData: undefined }, "consentData"], [{ submitterPhone: "123" }, "submitterPhone"], [{ athleteEmail: "artem@" }, "athleteEmail"], [{ weightKg: 19 }, "weightKg"], [{ weightKg: "много" }, "weightKg"], [{ experienceYears: 2.5 }, "experienceYears"],
    [{ rank: "ЗМС" }, "rank"], [{ firstName: "<b>Артём</b>" }, "firstName"], [{ comment: "а".repeat(1001) }, "comment"], [{ birthDate: "05.03.2012" }, "birthDate"], [{ weightCategory: "66" }, "weightCategory"],
  ])("%j", (over, field) => expect(Object.keys(fieldsOf(applicationFormSchema, { ...APPLICATION, ...over }))).toEqual([field]));
  it("у спортсмена и родителя разные email, сам спортсмен пишет один", () => { const same = { ...APPLICATION, athleteEmail: "ANNA@example.test" }; expect(fieldsOf(applicationFormSchema, same)).toHaveProperty("athleteEmail"); expect(fieldsOf(applicationFormSchema, { ...same, submitterRole: "SELF" })).toEqual({}); });
  it("отправка требует мероприятие и длительность заполнения", () => { expect(Object.keys(fieldsOf(submitSchema, APPLICATION)).sort()).toEqual(["elapsedMs", "eventId"]); expect(MIN_FILL_MS).toBe(3000); });
});

describe("вход и анкеты", () => {
  const user = { role: "ATHLETE", firstName: "Артём", lastName: "Борцов", email: " Artem@Example.test ", password: "Tatami-Sochi-27" };
  it("email приводится к нижнему регистру", () => expect(parseInput(registerSchema, user)).toMatchObject({ data: { email: "artem@example.test" } }));
  it.each(["ADMIN", "PARENT", "AGENT", undefined])("самому стать %s нельзя", (role) => expect(fieldsOf(registerSchema, { ...user, role })).toHaveProperty("role"));
  it("пароли должны совпасть", () => expect(fieldsOf(setPasswordSchema, { token: "x".repeat(40), password: "Tatami-Sochi-27", repeat: "Tatami-Sochi-28" })).toEqual({ repeat: "Пароли не совпадают" }));
  it("без согласия анкета не проходит", () => expect(fieldsOf(athleteOnboardingSchema, {})).toMatchObject({ consent: "Без согласия кабинет не открыть", birthDate: "Укажи дату рождения" }));
  it("списки тренера через запятую", () => expect(parseInput(coachOnboardingSchema, { bio: "Мастер спорта, тренирую с 2010 года", disciplines: "Дзюдо, , ОФП", cities: "Сочи" })).toMatchObject({ data: { disciplines: ["Дзюдо", "ОФП"], cities: ["Сочи"] } }));
});

describe("тренер", () => {
  it("хватает одного показателя", () => expect(parseInput(metricsSchema, { WEIGHT: "64.5" })).toMatchObject({ ok: true, data: { WEIGHT: 64.5 } }));
  it("пустая форма и числа вне границ", () => { expect(fieldsOf(metricsSchema, {})).toEqual({ form: "Заполните хотя бы один показатель" }); expect(fieldsOf(metricsSchema, { RESTING_PULSE: 300, READINESS: 0 })).toEqual({ RESTING_PULSE: "Не больше 140", READINESS: "Не меньше 1" }); });
});

describe("админка", () => {
  const event = { type: "CAMP", title: "Летний сбор", city: "Сочи", address: "ул. Спортивная, 1", startDate: "2027-06-25", endDate: "2027-07-04", price: "45000", capacity: "30", level: "Любой", gender: "ANY", description: "Десять дней", included: "Тренировки\n\n Питание ", coverImage: "/covers/arena.webp", coachIds: "c1" };
  it("мероприятие: строки в числа и списки", () => expect(parseInput(eventSchema, event)).toMatchObject({ ok: true, data: { price: 45_000, included: ["Тренировки", "Питание"], coachIds: ["c1"] } }));
  it.each([[{ endDate: "2027-06-24" }, "endDate"], [{ endDate: "2027-08-24" }, "endDate"], [{ capacity: 0 }, "capacity"], [{ price: -1 }, "price"], [{ coverImage: "https://evil.test/x.png" }, "coverImage"], [{ included: " \n " }, "included"]])("%j", (over, field) => expect(Object.keys(fieldsOf(eventSchema, { ...event, ...over }))).toEqual([field]));
  it("пункт программы", () => { const item = { dayNumber: 1, timeStart: "10:00", timeEnd: "11:00", title: "Рандори", kind: "TACHIWAZA" }; expect(fieldsOf(programSchema, item)).toEqual({}); expect(fieldsOf(programSchema, { ...item, timeEnd: "09:00" })).toHaveProperty("timeEnd"); expect(fieldsOf(programSchema, { ...item, timeStart: "25:00" })).toHaveProperty("timeStart"); });
  it("массовое действие: один id или несколько", () => { expect(parseInput(bulkSchema, { op: "publish", ids: "1" })).toMatchObject({ data: { ids: ["1"] } }); expect(fieldsOf(bulkSchema, { op: "publish" })).toEqual({ ids: "Отметьте мероприятия" }); });
  it("отказ по заявке требует причину", () => { const base = { ...APPLICATION, emergencyContactPhone: "8 900 111-22-34" }; expect(fieldsOf(reviewSchema, { ...base, outcome: "REJECT" })).toHaveProperty("reason"); expect(parseInput(reviewSchema, { ...base, outcome: "CONFIRM" })).toMatchObject({ ok: true, data: { emergencyContactPhone: "+79001112234" } }); expect(fieldsOf(reviewSchema, { ...base, outcome: "CONFIRM", emergencyContactPhone: "1" })).toHaveProperty("emergencyContactPhone"); });
  it("порог агента от 0,5 до 1", () => { expect(fieldsOf(agentSettingsSchema, { reviewThreshold: "0.4" })).toHaveProperty("reviewThreshold"); expect(parseInput(agentSettingsSchema, { reviewThreshold: "0.9", dryRun: "on" })).toMatchObject({ data: { reviewThreshold: 0.9, dryRun: true } }); });
  it("категория", () => { expect(fieldsOf(categorySchema, { label: "60", minKg: 55, maxKg: 60 })).toHaveProperty("label"); expect(fieldsOf(categorySchema, { label: "-60", minKg: 60, maxKg: 55 })).toHaveProperty("maxKg"); });
  it("товар и предзаказ", () => { expect(parseInput(productSchema, { title: "Футболка", description: "Хлопок", price: 2500, image: "tee", sizes: "S, M,M , L", published: "on" })).toMatchObject({ data: { sizes: ["S", "M", "L"], published: true } }); expect(fieldsOf(preorderSchema, { quantity: 6 })).toEqual({ variantId: "Выбери размер", quantity: "Не больше 5 за раз" }); });
  it("страница собирается обратно в те же блоки", () => {
    const blocks = blocksSchema.parse([{ type: "text", title: "О нас", body: "Текст" }, { type: "list", title: "Цели", items: ["А"] }, { type: "figures", title: "Цифры", sample: true, items: [{ value: "15 %", label: "на детей" }] }]);
    const form = { "b0.title": "О нас", "b0.body": "Новый текст", "b1.title": "Цели", "b1.items": "А\n\nБ", "b2.title": "Цифры", "b2.items": "20 % | на детей | и зал", type: "script" };
    expect(blocksSchema.parse(blocksFromForm(blocks, form))).toEqual([{ type: "text", title: "О нас", body: "Новый текст" }, { type: "list", title: "Цели", items: ["А", "Б"] }, { type: "figures", title: "Цифры", sample: false, items: [{ value: "20 %", label: "на детей|и зал" }] }]);
  });
});

describe("публичные фильтры", () => {
  it("мусор в адресе отбрасывается, страница открывается", () => expect(eventFilterSchema.parse({ group: "U99", gender: "X", priceMax: "дорого", page: "-3", sort: "evil", type: "CAMP", city: " Сочи " })).toEqual({ type: "CAMP", city: "Сочи", sort: "date", page: 1 }));
  it("порядок и страница условиями не считаются", () => { expect(activeFilters(eventFilterSchema.parse({ sort: "price", page: "2" }))).toBe(0); expect(activeFilters(eventFilterSchema.parse({ city: "Сочи", priceMax: "50000", sort: "price" }))).toBe(2); });
});

describe("сводка", () => {
  it("число, которого нет в фактах, выдаёт выдумку", () => { const facts = ["Хват: было 38,5, стало 41 кг.", "Учи-коми: 1 200 повт."]; expect(inventsNumbers("Хват вырос с 38.5 до 41 кг, учи-коми 1200", facts)).toBe(false); expect(inventsNumbers("Хват вырос на 6 %", facts)).toBe(true); expect(inventsNumbers("Хват растёт", facts)).toBe(false); });
  it("период только из списка", () => { expect(periodSchema.parse({ days: "7" })).toEqual({ days: 7 }); expect(periodSchema.parse({ days: 9999 })).toEqual({ days: 30 }); });
});

describe("ошибки понятны человеку", () => {
  const SCHEMAS = Object.entries<unknown>({ ...content, ...events, ...users, ...summary, ...account, ...coach, ...merch, agentSettingsSchema, applicationFormSchema, submitSchema, reviewSchema }).filter((e): e is [string, z.ZodType] => e[1] instanceof z.ZodType);
  /** Пусто, не тот тип, слишком мало и слишком много: в каждом случае текст по-русски. */
  const spoiled = (keys: string[]) => [{}, ...[[], true, "", "x".repeat(5000), -1, 1e9].map((v) => Object.fromEntries(keys.map((k) => [k, v])))];

  it("схем не меньше двадцати", () => expect(SCHEMAS.length).toBeGreaterThanOrEqual(20));
  it.each(SCHEMAS)("%s", (_, schema) => {
    const keys = Object.keys((schema as z.ZodObject).shape ?? {});
    for (const raw of spoiled(keys)) for (const [field, message] of Object.entries(fieldsOf(schema, raw))) expect(message, `${field}: ${JSON.stringify(raw).slice(0, 60)}`).toMatch(/^[А-ЯЁ]/);
  });
});
