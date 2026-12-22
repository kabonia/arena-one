import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { processApplication } from "@/lib/agent/pipeline";
import { agentDashboard, applicationExists, getReview, listApplications, recentRuns, reviewFilterSchema } from "@/lib/applications/queries";
import { decideByAdmin, reviewSchema } from "@/lib/applications/review";
import { isoDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { mailsTo } from "@/tests/support/context";
import { birthFor } from "@/tests/support/birth";
import { actorOf, book, makeApplication, makeAthlete, makeCoach, makeEvent, makeUser } from "@/tests/support/factory";
import { form } from "@/tests/support/form";
import { unique } from "@/tests/support/unique";

type Payload = ReturnType<typeof form>;
const admin = async () => actorOf(await makeUser("ADMIN"));
const load = (id: string) => db.application.findUniqueOrThrow({ where: { id }, include: { booking: true, athlete: true } });
/** Форма решения: поля заявки плюс правки админа. */
const input = (p: Payload, over: Record<string, unknown> = {}): z.output<typeof reviewSchema> =>
  reviewSchema.parse({ outcome: "CONFIRM", lastName: p.lastName, firstName: p.firstName, birthDate: p.birthDate, gender: p.gender, city: p.city, athleteEmail: p.athleteEmail, weightKg: p.weightKg, weightCategory: p.weightCategory, rank: p.rank, experienceYears: p.experienceYears, club: p.club, emergencyContactName: p.emergencyContactName, emergencyContactPhone: p.emergencyContactPhone, ...over });
async function pending(over: Record<string, unknown> = {}, event?: { id: string }) {
  const app = await makeApplication((event ?? (await makeEvent())).id, { weightKg: 80, ...over });
  await processApplication(app.id, { step: { backoffMs: 1 } });
  return { app, p: app.formPayload as Payload };
}

describe("решение администратора", () => {
  it("подтверждает с правкой: правка в брони, в журнале и отдельно от исходной формы", async () => {
    const { app, p } = await pending();
    const by = await admin();
    expect(await decideByAdmin(by, app.id, input(p, { weightCategory: "-81" }))).toEqual({ ok: true, data: { status: "CONFIRMED" } });
    const done = await load(app.id);
    expect(done).toMatchObject({ status: "CONFIRMED", booking: { status: "CONFIRMED" }, reviewed: { weightCategory: "-81" }, formPayload: { weightCategory: "-66" }, athlete: { email: p.athleteEmail } });
    const log = await db.auditLog.findMany({ where: { entityId: app.id, actorId: by.id }, orderBy: { createdAt: "asc" } });
    expect(log.map((l) => l.action)).toEqual(["application.confirm", "application.corrected"]);
    expect(log[0]!.diff).toMatchObject({ status: ["NEEDS_REVIEW", "CONFIRMED"] });
    expect(log[1]!.diff).toEqual({ weightCategory: ["-66", "-81"] });
  });

  it("перекрывает автоподтверждение: бронь отменена, причина ушла заявителю", async () => {
    const app = await makeApplication((await makeEvent()).id);
    await processApplication(app.id);
    const p = app.formPayload as Payload;
    expect(await decideByAdmin(await admin(), app.id, input(p, { outcome: "REJECT", reason: "Нет справки" }))).toMatchObject({ ok: true, data: { status: "REJECTED" } });
    expect(await load(app.id)).toMatchObject({ status: "REJECTED", statusReasons: ["Нет справки"], booking: { status: "CANCELLED" } });
    expect(mailsTo(p.submitterEmail).at(-1)!.text).toContain("– Нет справки");
  });

  it("отказ → подтверждение → лист ожидания: каждый переход возможен и записан", async () => {
    const { app, p } = await pending({ weightKg: 64, comment: "Есть вопрос?" });
    const by = await admin();
    for (const [outcome, status, booking] of [["REJECT", "REJECTED", undefined], ["CONFIRM", "CONFIRMED", "CONFIRMED"], ["WAITLIST", "WAITLIST", "WAITLIST"], ["CONFIRM", "CONFIRMED", "CONFIRMED"]] as const) {
      expect((await decideByAdmin(by, app.id, input(p, { outcome, reason: "Проверка" }))).ok).toBe(true);
      const now = await load(app.id);
      expect([now.status, now.booking?.status]).toEqual([status, booking]);
    }
    expect(await db.auditLog.count({ where: { entityId: app.id, actorId: by.id } })).toBe(4);
    expect(await db.booking.count({ where: { sourceApplicationId: app.id } })).toBe(1);
    expect(mailsTo(p.athleteEmail)).toHaveLength(1);
  });

  it("сверх вместимости не пускает, но в лист ожидания ставит", async () => {
    const event = await makeEvent({ capacity: 1 });
    await book(event.id, (await makeAthlete()).id);
    const { app, p } = await pending({}, event);
    const by = await admin();
    expect(await decideByAdmin(by, app.id, input(p))).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
    expect((await load(app.id)).status).toBe("NEEDS_REVIEW");
    expect(await decideByAdmin(by, app.id, input(p, { outcome: "WAITLIST" }))).toMatchObject({ ok: true, data: { status: "WAITLIST" } });
  });
  it("уже подтверждённого можно подтвердить снова: своё место он не занимает дважды", async () => {
    const event = await makeEvent({ capacity: 1 });
    const app = await makeApplication(event.id);
    await processApplication(app.id);
    expect(await decideByAdmin(await admin(), app.id, input(app.formPayload as Payload))).toMatchObject({ ok: true, data: { status: "CONFIRMED" } });
  });

  it("исправленный email: место переходит новому кабинету, прежний его не держит", async () => {
    const event = await makeEvent({ capacity: 1 });
    const app = await makeApplication(event.id);
    await processApplication(app.id);
    const wrong = (await load(app.id)).athleteId!;
    const right = `right-${unique()}@example.test`;
    expect(await decideByAdmin(await admin(), app.id, input(app.formPayload as Payload, { athleteEmail: right }))).toMatchObject({ ok: true, data: { status: "CONFIRMED" } });
    expect(await load(app.id)).toMatchObject({ athlete: { email: right }, booking: { status: "CONFIRMED" } });
    expect(await db.booking.findUnique({ where: { eventId_athleteId: { eventId: event.id, athleteId: wrong } } })).toMatchObject({ status: "CANCELLED", sourceApplicationId: null });
  });
  it("спортсмен уже в списке по другой заявке: второе место не занимает", async () => {
    const event = await makeEvent({ capacity: 1 });
    const athlete = await makeAthlete();
    await book(event.id, athlete.id);
    const { app, p } = await pending({ athleteEmail: athlete.email }, event);
    expect(await decideByAdmin(await admin(), app.id, input(p))).toMatchObject({ ok: true, data: { status: "CONFIRMED" } });
    expect(await db.booking.count({ where: { eventId: event.id } })).toBe(1);
  });
  it("заблокированному и на удалённое мероприятие места не даём", async () => {
    const { app, p } = await pending();
    const blocked = await makeAthlete({ status: "BLOCKED" });
    expect(await decideByAdmin(await admin(), app.id, input(p, { athleteEmail: blocked.email }))).toMatchObject({ error: { fields: { athleteEmail: expect.stringContaining("заблокирован") } } });
    await db.event.update({ where: { id: app.eventId }, data: { deletedAt: new Date() } });
    expect(await decideByAdmin(await admin(), app.id, input(p))).toMatchObject({ error: { code: "CONFLICT" } });
    expect(await decideByAdmin(await admin(), app.id, input(p, { outcome: "REJECT", reason: "Мероприятие отменено" }))).toMatchObject({ ok: true });
  });

  it("возраст, согласия и чужая роль проверяются и у админа", async () => {
    const { app, p } = await pending();
    const by = await admin();
    expect(await decideByAdmin(by, app.id, input(p, { birthDate: isoDay(birthFor(10)) }))).toMatchObject({ ok: false, error: { fields: { birthDate: expect.stringContaining("принимаем 13–18 лет") } } });
    expect(await decideByAdmin(by, app.id, input(p, { athleteEmail: (await makeCoach()).email }))).toMatchObject({ ok: false, error: { fields: { athleteEmail: "Этот email занят другой ролью" } } });
    const silent = await makeApplication((await makeEvent()).id, { consentData: false });
    expect(await decideByAdmin(by, silent.id, input(silent.formPayload as Payload))).toMatchObject({ ok: false, error: { message: "В заявке нет согласий, принять её нельзя" } });
  });
  it("заявки нет", async () => expect(await decideByAdmin(await admin(), "нет", input(form()))).toMatchObject({ error: { code: "NOT_FOUND" } }));
});

describe("очередь ревью", () => {
  it("показывает, что заполнил человек и что распознал агент", async () => {
    const { app } = await pending({ weightKg: 64, rank: "UNSURE", comment: "Разряд вроде бы второй" });
    const review = (await getReview(app.id, 0.8))!;
    const field = (key: string) => review.fields.find((f) => f.key === key)!;
    expect(field("rank")).toMatchObject({ human: null, agent: "II", confidence: 0.62, low: true, differs: true });
    expect(field("weightKg")).toMatchObject({ human: 64, agent: 64, low: false, differs: false });
    expect(field("lastName")).toMatchObject({ human: "Борцов", agent: null, confidence: null, low: false });
    expect(review.run!.events.length).toBeGreaterThan(3);
    expect(review.history.map((h) => h.action)).toEqual(["application.escalate"]);
    expect(await getReview("нет", 0.8)).toBeNull();
    expect([await applicationExists(app.id), await applicationExists("нет")]).toEqual([true, false]);
  });

  it("вкладки, поиск и счётчик", async () => {
    const lastName = `Борцов${"абвгдежзик"[Math.floor(Math.random() * 10)]}${unique().replace(/\d/g, "ж").replace(/[a-f]/g, "к")}`;
    const event = await makeEvent();
    const { app } = await pending({ lastName }, event);
    const find = (tab: string) => listApplications(reviewFilterSchema.parse({ tab, q: lastName }));
    const found = await find("review");
    expect(found.items).toMatchObject([{ id: app.id, status: "NEEDS_REVIEW", event: event.title, name: `${lastName} Артём` }]);
    expect(found.waiting).toBeGreaterThan(0);
    expect((await find("done")).total).toBe(0);
    expect((await find("all")).total).toBe(1);
    expect((await listApplications(reviewFilterSchema.parse({ tab: "x", q: event.title, sort: "new", page: "1" }))).items).toHaveLength(1);
  });

  it("дашборд считает доли, точность и стоимость", async () => {
    await pending();
    const ok = await makeApplication((await makeEvent()).id);
    await processApplication(ok.id);
    const d = await agentDashboard(1);
    expect(d.total).toBeGreaterThanOrEqual(2);
    expect(d.autoShare).toBeGreaterThan(0);
    expect(d.autoShare).toBeLessThanOrEqual(1);
    expect(d.accuracy).toBeGreaterThan(0.9);
    expect(d.byDecision.AUTO_CONFIRM).toBeGreaterThan(0);
    expect(d.byDecision.NEEDS_REVIEW).toBeGreaterThan(0);
    expect(d.medianMs).toBeGreaterThan(0);
    expect(d.costPerApplication).toBeGreaterThanOrEqual(0);
    expect((await recentRuns()).length).toBeGreaterThan(0);
  });
  it("пустой период: прочерки вместо нулей", async () => expect(await agentDashboard(-1)).toMatchObject({ total: 0, autoShare: null, accuracy: null, medianMs: null, costPerApplication: 0 }));
});
