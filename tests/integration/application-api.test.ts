import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/applications/route";
import { getQueue } from "@/lib/agent/queue";
import { LIMITS } from "@/lib/auth/rate-limit";
import { db } from "@/lib/db";
import { context, loginAs } from "@/tests/support/context";
import { makeAthlete, makeEvent } from "@/tests/support/factory";
import { form } from "@/tests/support/form";

const post = (body: unknown, headers: Record<string, string> = { origin: "http://localhost:3000" }) =>
  POST(new Request("http://localhost:3000/api/applications", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) }));
const submit = (eventId: string, over: Record<string, unknown> = {}) => ({ ...form(over), eventId, elapsedMs: 12_000, ...over });
const countFor = (eventId: string) => db.application.count({ where: { eventId } });

describe("POST /api/applications", () => {
  it("принимает заявку гостя и ставит её в очередь", async () => {
    const event = await makeEvent();
    const res = await post(submit(event.id, { submitterPhone: "8 900 111-22-33" }));
    expect(res.status).toBe(202);
    const { id } = (await res.json()) as { id: string };
    expect(await db.application.findUniqueOrThrow({ where: { id } })).toMatchObject({ eventId: event.id, status: "NEW", submittedById: null, athleteId: null, formPayload: { submitterPhone: "8 900 111-22-33", weightKg: 64 } });
    const job = await getQueue().getJob(id);
    expect(job?.data).toEqual({ applicationId: id });
    await job?.remove();
  });

  it("помнит, кто подал", async () => {
    const [event, athlete] = await Promise.all([makeEvent(), makeAthlete()]);
    loginAs(athlete);
    const { id } = (await (await post(submit(event.id))).json()) as { id: string };
    expect((await db.application.findUniqueOrThrow({ where: { id } })).submittedById).toBe(athlete.id);
  });

  it("повторная отправка тех же данных не создаёт вторую заявку", async () => {
    const event = await makeEvent();
    const body = submit(event.id);
    const results = await Promise.all([post(body), post(body), post({ ...body, lastName: ` ${body.lastName.toUpperCase()} `, elapsedMs: 90_000 })]);
    const ids = await Promise.all(results.map(async (r) => ((await r.json()) as { id: string }).id));
    expect(results.map((r) => r.status)).toEqual([202, 202, 202]);
    expect(new Set(ids).size).toBe(1);
    expect(await countFor(event.id)).toBe(1);
  });

  it("ошибки формы возвращает по полям", async () => {
    const event = await makeEvent();
    const res = await post(submit(event.id, { athleteEmail: "нет", consentParent: false }));
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ code: "VALIDATION", message: "Проверьте поля формы", fields: { athleteEmail: "Проверьте email: похоже, есть опечатка", consentParent: "Без согласия на участие заявку не принять" } });
    expect(await countFor(event.id)).toBe(0);
  });

  it.each([["заполнена ловушка", { website: "http://spam.test" }], ["слишком быстро", { elapsedMs: 800 }]])("боту отвечает как человеку, но ничего не сохраняет: %s", async (_, over) => {
    const event = await makeEvent();
    const res = await post(submit(event.id, over));
    expect([res.status, await res.json()]).toEqual([202, { id: "accepted" }]);
    expect(await countFor(event.id)).toBe(0);
  });

  it.each([["чужой сайт", { origin: "https://evil.test" }], ["без адреса", {}]])("%s: запрос отклонён", async (_, headers) => {
    const event = await makeEvent();
    expect((await post(submit(event.id), headers as Record<string, string>)).status).toBe(403);
  });

  it("битый JSON: 422, а не падение", async () => expect((await post("{")).status).toBe(422));

  it.each([["снято с публикации", { published: false }, 404], ["уже началось", { inDays: 0 }, 409], ["прошло", { inDays: -20 }, 409]])("мероприятие %s", async (_, input, status) => {
    const event = await makeEvent(input);
    expect((await post(submit(event.id))).status).toBe(status);
    expect(await countFor(event.id)).toBe(0);
  });
  it("удалённое и несуществующее мероприятие: 404", async () => {
    const event = await makeEvent();
    await db.event.update({ where: { id: event.id }, data: { deletedAt: new Date() } });
    expect((await post(submit(event.id))).status).toBe(404);
    expect((await post(submit("нет"))).status).toBe(404);
  });

  it("лимит на адрес: лишняя заявка получает 429, другой адрес работает", async () => {
    for (let i = 0; i < LIMITS.application.max; i++) await post("{}");
    const event = await makeEvent();
    const res = await post(submit(event.id));
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ code: "RATE_LIMITED" });
    context.ip = `${context.ip}-other`;
    expect((await post(submit(event.id))).status).toBe(202);
  });
});
