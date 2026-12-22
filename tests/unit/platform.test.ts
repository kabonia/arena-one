import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { cn } from "@/lib/cn";
import { getEnv } from "@/lib/env";
import { handle, readJson, respond, sameOrigin } from "@/lib/http";
import { log, mask, maskText } from "@/lib/log";
import { pageField, pagesOf, searchField, skipTake } from "@/lib/paging";
import { paymentProvider } from "@/lib/payments/provider";
import { fail, ok } from "@/lib/result";
import { brandToken, getBaseUrl } from "@/lib/site";
import { applyTokens, parseTokens } from "@/lib/tokens";
import { formToObject, parseInput } from "@/lib/validation";

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("ответы API", () => {
  it.each([["VALIDATION", 422], ["UNAUTHORIZED", 401], ["FORBIDDEN", 403], ["NOT_FOUND", 404], ["CONFLICT", 409], ["RATE_LIMITED", 429], ["INTERNAL", 500]] as const)("%s → %i и единый формат", async (code, status) => {
    const res = respond(fail(code, "Текст", { email: "Проверьте" }));
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ code, message: "Текст", fields: { email: "Проверьте" } });
  });
  it("без полей ключа fields нет", async () => expect(await respond(fail("CONFLICT", "Текст")).json()).toEqual({ code: "CONFLICT", message: "Текст" }));
  it("успех отдаёт данные и свой статус", async () => { const res = respond(ok({ id: 1 }), 202); expect([res.status, await res.json()]).toEqual([202, { id: 1 }]); });
  it("исключение превращается в 500 без подробностей", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const res = await handle(async () => { throw new Error("пароль базы"); })();
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("пароль базы");
  });
});

describe("свой источник запроса", () => {
  const from = (headers: Record<string, string>) => sameOrigin(new Request("http://localhost:3000/api/applications", { method: "POST", headers }));
  it("свой адрес", () => expect(from({ origin: "http://localhost:3000" })).toBe(true));
  it("за прокси сверяет адрес, который видел человек", () => expect(from({ origin: "https://arena.test", "x-forwarded-host": "arena.test" })).toBe(true));
  it.each<Record<string, string>>([{}, { origin: "null" }, { origin: "https://evil.test" }, { origin: "https://evil.test", host: "localhost:3000" }])("чужой или пустой: %j", (headers) => expect(from(headers)).toBe(false));
});

describe("тело запроса", () => {
  const body = (text: string) => new Request("http://localhost", { method: "POST", body: text });
  it("JSON", async () => expect(await readJson(body('{"a":1}'))).toEqual({ a: 1 }));
  it("мусор и слишком большое тело: null", async () => { expect(await readJson(body("{"))).toBeNull(); expect(await readJson(body(JSON.stringify("а".repeat(30_000))))).toBeNull(); });
});

describe("разбор ввода", () => {
  const schema = z.object({ email: z.email("Проверьте email"), age: z.coerce.number({ error: "Число" }).min(13, "От 13") });
  it("первая ошибка каждого поля", () => expect(parseInput(schema, { email: "x", age: 5 })).toEqual({ ok: false, error: { code: "VALIDATION", message: "Проверьте поля формы", fields: { email: "Проверьте email", age: "От 13" } } }));
  it("ошибка всей формы попадает в form", () => expect(parseInput(z.object({}).refine(() => false, "Заполните"), {})).toMatchObject({ error: { fields: { form: "Заполните" } } }));
  it("форма: пустое пропадает, повторы массивом, служебное отброшено", () => {
    const form = new FormData();
    for (const [k, v] of [["name", "Артём"], ["note", ""], ["ids", "1"], ["ids", "2"], ["one", "1"], ["$ACTION_ID", "x"]] as const) form.append(k, v);
    expect(formToObject(form)).toEqual({ name: "Артём", note: undefined, ids: ["1", "2"], one: "1" });
  });
  it("страницы и поиск терпят мусор в адресе", () => { expect([pageField.parse("2"), pageField.parse("-1"), pageField.parse("abc")]).toEqual([2, 1, 1]); expect([searchField.parse(" Борцов "), searchField.parse("  "), searchField.parse(["a"])]).toEqual(["Борцов", undefined, undefined]); });
  it("постраничный вывод", () => { expect(skipTake(3)).toEqual({ skip: 40, take: 20 }); expect([pagesOf(0), pagesOf(20), pagesOf(21)]).toEqual([1, 1, 2]); });
});

describe("журнал", () => {
  it("прячет персональные данные, id заявки оставляет", () => expect(mask({ applicationId: "app-1", email: "a@b.test", athlete: { firstName: "Артём", birthDate: "2012-03-05" }, list: ["звоните 8 900 111-22-33"], step: 1, empty: null })).toEqual({ applicationId: "app-1", email: "[скрыто]", athlete: { firstName: "[скрыто]", birthDate: "[скрыто]" }, list: ["звоните [телефон]"], step: 1, empty: null }));
  it("чистит текст ошибок", () => expect(mask({ error: new Error("нет anna@example.test, +7 (900) 111-22-33") })).toEqual({ error: { name: "Error", message: "нет a***@example.test, [телефон]" } }));
  it("число и дату за телефон не принимает", () => expect(maskText("12 500 ₽, 05.06.2027, 89")).toBe("12 500 ₽, 05.06.2027, 89"));
  it("пишет одной строкой JSON", () => { const spy = vi.spyOn(console, "info").mockImplementation(() => undefined); log.info("agent.step", { applicationId: "app-1", phone: "+79001112233" }); expect(JSON.parse(String(spy.mock.calls[0]![0]))).toMatchObject({ level: "info", event: "agent.step", applicationId: "app-1", phone: "[скрыто]" }); });
});

describe("окружение и токены", () => {
  it("пустые строки из .env считаются незаданными", () => { vi.stubEnv("AGENT_REVIEW_THRESHOLD", ""); vi.stubEnv("AI_API_KEY", ""); expect(getEnv()).toMatchObject({ AGENT_REVIEW_THRESHOLD: 0.8, AGENT_DRY_RUN: false }); expect(getEnv().AI_API_KEY).toBeUndefined(); });
  it("неверное значение не запускает приложение", () => { vi.stubEnv("AGENT_REVIEW_THRESHOLD", "80"); expect(() => getEnv()).toThrow(); });
  it("бренд-цвета совпадают с ТЗ", () => expect([brandToken("--brand-navy"), brandToken("--brand-blue"), brandToken("--brand-white")].map((c) => c.slice(1))).toEqual(["0B1530", "146BFF", "FFFFFF"]));
  it("подставляет токены и не молчит о неизвестных", () => { const tokens = parseTokens(`:root {\n  --a: ${"#"}112233;\n}`); expect(applyTokens('fill="var(--a)"', tokens)).toBe(`fill="${"#"}112233"`); expect(() => applyTokens("var(--b)", tokens)).toThrow("--b"); });
  it("адрес сайта из окружения", () => { expect(getBaseUrl()).toBe("http://localhost:3000"); vi.stubEnv("NEXTAUTH_URL", ""); expect(getBaseUrl()).toBe("http://localhost:3000"); });
  it("классы: последний размер побеждает, display и caps уживаются с цветом", () => { expect(cn("text-sm", "text-lg")).toBe("text-lg"); expect(cn("display text-4xl", "text-brand")).toBe("display text-4xl text-brand"); });
  it("оплата в MVP недоступна и честно об этом говорит", async () => expect(await paymentProvider.start({ bookingId: "1", amount: 1, description: "", returnUrl: "" })).toMatchObject({ kind: "unavailable" }));
});
