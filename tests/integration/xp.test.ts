import { describe, expect, it } from "vitest";
import { completeEvent } from "@/lib/admin/events";
import { announce, awardAchievement, addNote, coachAthletes, coachEvents, correctMetric, eventRoster, listNotes, manualAchievements, markAttendance, metricsSchema, rateTechnique, recentMetrics, recordMetrics } from "@/lib/coach/service";
import { addDays, isoDay, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { XP } from "@/lib/gamification/config";
import { awardFact, collectFacts } from "@/lib/gamification/progress";
import { actorOf, book, makeAthlete, makeCoach, makeEvent, makeUser } from "@/tests/support/factory";

/** Тренер, его сбор, который идёт третий день, и участник. */
async function camp({ days = 10, startedAgo = 2 } = {}) {
  const coach = await makeCoach();
  const event = await makeEvent({ inDays: -startedAgo, days, coachIds: [coach.id] });
  const athlete = await makeAthlete();
  const booking = await book(event.id, athlete.id);
  return { coach: actorOf(coach), event, athlete, booking };
}
const xpOf = async (userId: string) => (await db.athleteProfile.findUniqueOrThrow({ where: { userId } })).xp;
const log = async (userId: string) => (await db.xpTransaction.findMany({ where: { userId }, orderBy: { createdAt: "asc" } })).map((t) => [t.reason, t.amount]);
const measure = (v: Record<string, number>) => metricsSchema.parse(v);
const day = (shift = 0) => isoDay(addDays(today(), shift));

describe("посещаемость", () => {
  it("отметка даёт XP один раз, даже если нажать трижды и вдвоём", async () => {
    const { coach, event, athlete, booking } = await camp();
    const mark = () => markAttendance(coach, { bookingId: booking.id, date: day(), present: true });
    await Promise.all([mark(), mark(), mark()]);
    expect((await log(athlete.id)).filter(([r]) => r === "ATTENDANCE")).toEqual([["ATTENDANCE", XP.ATTENDANCE]]);
    expect(await db.xpTransaction.findFirst({ where: { userId: athlete.id, reason: "ATTENDANCE" } })).toMatchObject({ eventId: event.id, refId: `${booking.id}:${day()}` });
    expect(await db.athleteProfile.findUnique({ where: { userId: athlete.id } })).toMatchObject({ xp: XP.ATTENDANCE, streakDays: 1 });
  });
  it("снятая отметка возвращает XP записью «исправление», повторная начисляет снова", async () => {
    const { coach, athlete, booking } = await camp();
    const mark = (present: boolean) => markAttendance(coach, { bookingId: booking.id, date: day(), present });
    await mark(true); await mark(false);
    expect(await xpOf(athlete.id)).toBe(0);
    await mark(true);
    expect(await log(athlete.id)).toEqual([["ATTENDANCE", 20], ["REVERSAL", -20], ["ATTENDANCE", 20]]);
    expect(await xpOf(athlete.id)).toBe(20);
  });
  it("дата вне сбора и будущий день не принимаются", async () => {
    const { coach, booking } = await camp();
    expect(await markAttendance(coach, { bookingId: booking.id, date: day(-3), present: true })).toMatchObject({ error: { message: "Дата вне сбора" } });
    expect(await markAttendance(coach, { bookingId: booking.id, date: day(1), present: true })).toMatchObject({ error: { message: "Этот день ещё не наступил" } });
  });
  it("чужой тренер и отменённая бронь", async () => {
    const { booking, coach } = await camp();
    expect(await markAttendance(actorOf(await makeCoach()), { bookingId: booking.id, date: day(), present: true })).toMatchObject({ error: { code: "FORBIDDEN" } });
    await db.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED" } });
    expect(await markAttendance(coach, { bookingId: booking.id, date: day(), present: true })).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
});

describe("метрики", () => {
  it("взвешивание меняет категорию и даёт XP раз в день", async () => {
    const { coach, athlete } = await camp();
    await recordMetrics(coach, athlete.id, measure({ WEIGHT: 71.5 }));
    await recordMetrics(coach, athlete.id, measure({ WEIGHT: 71.2 }));
    expect((await log(athlete.id)).filter(([r]) => r === "WEIGH_IN")).toEqual([["WEIGH_IN", XP.WEIGH_IN]]);
    const profile = await db.athleteProfile.findUniqueOrThrow({ where: { userId: athlete.id }, include: { weightCategory: true } });
    expect([Number(profile.weightKg), profile.weightCategory?.label]).toEqual([71.2, "-73"]);
  });
  it("три разных показателя за день: «метрики заполнены», даже если внесены по одному", async () => {
    const { coach, athlete } = await camp();
    await recordMetrics(coach, athlete.id, measure({ RESTING_PULSE: 60 }));
    await recordMetrics(coach, athlete.id, measure({ GRIP: 38 }));
    expect((await log(athlete.id)).some(([r]) => r === "METRICS_FILLED")).toBe(false);
    await recordMetrics(coach, athlete.id, measure({ READINESS: 8 }));
    expect((await log(athlete.id)).filter(([r]) => r === "METRICS_FILLED")).toEqual([["METRICS_FILLED", XP.METRICS_FILLED]]);
  });
  it("рекорд: первый результат точка отсчёта, лучший даёт XP, худший нет", async () => {
    const { coach, athlete } = await camp();
    const grip = async (GRIP: number) => { const r = await recordMetrics(coach, athlete.id, measure({ GRIP })); return r.ok && r.data.records; };
    expect([await grip(38), await grip(41), await grip(40), await grip(41)]).toEqual([[], ["GRIP"], [], []]);
    expect((await log(athlete.id)).filter(([r]) => r === "PERSONAL_RECORD")).toHaveLength(1);
  });
  it("для пульса рекорд это меньше", async () => {
    const { coach, athlete } = await camp();
    await recordMetrics(coach, athlete.id, measure({ RESTING_PULSE: 62 }));
    expect(await recordMetrics(coach, athlete.id, measure({ RESTING_PULSE: 58 }))).toMatchObject({ data: { records: ["RESTING_PULSE"] } });
  });
  it("исправление: старая запись остаётся, рекорд по ошибке снимается", async () => {
    const { coach, athlete } = await camp();
    await recordMetrics(coach, athlete.id, measure({ GRIP: 38 }));
    await recordMetrics(coach, athlete.id, measure({ GRIP: 83 }));
    const wrong = await db.metric.findFirstOrThrow({ where: { athleteId: athlete.id, value: 83 } });
    expect(await correctMetric(coach, athlete.id, { metricId: wrong.id, value: 36 })).toEqual({ ok: true, data: null });
    expect((await recentMetrics(athlete.id)).map((m) => Number(m.value)).sort()).toEqual([36, 38]);
    expect(await db.metric.count({ where: { athleteId: athlete.id } })).toBe(3);
    expect((await log(athlete.id)).filter(([r]) => r === "PERSONAL_RECORD" || r === "REVERSAL")).toEqual([["PERSONAL_RECORD", 40], ["REVERSAL", -40]]);
    expect((await collectFacts(db, athlete.id)).facts.RECORDS).toBe(0);
    expect(await correctMetric(coach, athlete.id, { metricId: wrong.id, value: 37 })).toMatchObject({ error: { code: "CONFLICT" } });
    expect(await correctMetric(coach, athlete.id, { metricId: "нет", value: 37 })).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
  it("исправленный вес возвращает категорию, число вне границ не проходит", async () => {
    const { coach, athlete } = await camp();
    await recordMetrics(coach, athlete.id, measure({ WEIGHT: 95 }));
    const row = await db.metric.findFirstOrThrow({ where: { athleteId: athlete.id } });
    expect(await correctMetric(coach, athlete.id, { metricId: row.id, value: 500 })).toMatchObject({ error: { fields: { value: "От 20 до 200" } } });
    await correctMetric(coach, athlete.id, { metricId: row.id, value: 59 });
    expect(await db.athleteProfile.findUnique({ where: { userId: athlete.id }, include: { weightCategory: true } })).toMatchObject({ weightCategory: { label: "-60" } });
    expect(await db.auditLog.findFirst({ where: { entityId: row.id } })).toMatchObject({ action: "metric.corrected", diff: { value: [95, 59] } });
  });
});

describe("история неизменна", () => {
  it("XP и метрики нельзя переписать или удалить даже напрямую в базе", async () => {
    const { coach, athlete } = await camp();
    await recordMetrics(coach, athlete.id, measure({ WEIGHT: 64 }));
    const [xp, metric] = await Promise.all([db.xpTransaction.findFirstOrThrow({ where: { userId: athlete.id } }), db.metric.findFirstOrThrow({ where: { athleteId: athlete.id } })]);
    await expect(db.xpTransaction.update({ where: { id: xp.id }, data: { amount: 9999 } })).rejects.toThrow();
    await expect(db.xpTransaction.delete({ where: { id: xp.id } })).rejects.toThrow();
    await expect(db.metric.update({ where: { id: metric.id }, data: { value: 1 } })).rejects.toThrow();
    await expect(db.metric.delete({ where: { id: metric.id } })).rejects.toThrow();
  });
  it("один факт не начисляется дважды и в обход сервиса", async () => {
    const athlete = await makeAthlete();
    const fact = { userId: athlete.id, reason: "CAMP_COMPLETED" as const, refType: "Event", refId: "event-1" };
    expect(await db.$transaction((tx) => awardFact(tx, fact))).toBe(true);
    expect(await db.$transaction((tx) => awardFact(tx, fact))).toBe(false);
    await expect(db.xpTransaction.create({ data: { ...fact, amount: 200 } })).rejects.toThrow();
  });
});

describe("ачивки", () => {
  it("открываются по фактам и тянут за собой XP, уровень и предметы", async () => {
    const { coach, athlete } = await camp();
    const result = await recordMetrics(coach, athlete.id, measure({ WEIGHT: 64, IPPON: 5, RANDORI_ROUNDS: 10, READINESS: 9 }));
    expect(result.ok && result.data.unlocked).toEqual(expect.arrayContaining(["На весах", "Есть точка отсчёта", "В работе", "Иппон!", "Пять чистых"]));
    const profile = await db.athleteProfile.findUniqueOrThrow({ where: { userId: athlete.id } });
    expect(profile.xp).toBe((await log(athlete.id)).reduce((s, [, n]) => s + Number(n), 0));
    expect(profile.level).toBeGreaterThan(1);
    const items = (await db.userAvatarItem.findMany({ where: { userId: athlete.id }, include: { item: true } })).map((i) => i.item.code);
    expect(items).toEqual(expect.arrayContaining(["ocular-scan", "exo-full", "gi-chevron", "ocular-neuro"]));
    expect(items).not.toContain("exo-champion");
  });
  it("тренер выдаёт ручную один раз, автоматическую не может", async () => {
    const { coach, event, athlete } = await camp();
    const manual = await db.achievement.findUniqueOrThrow({ where: { code: "fair-play" } });
    expect((await manualAchievements(athlete.id)).map((a) => a.id)).toContain(manual.id);
    expect(await awardAchievement(coach, athlete.id, manual.id)).toEqual({ ok: true, data: { title: "Честная схватка" } });
    expect(await awardAchievement(coach, athlete.id, manual.id)).toMatchObject({ error: { code: "CONFLICT" } });
    expect(await db.xpTransaction.findMany({ where: { userId: athlete.id, reason: "ACHIEVEMENT" } })).toMatchObject([{ amount: manual.xpReward, refId: "fair-play", eventId: event.id }]);
    expect(await db.auditLog.findFirst({ where: { actorId: coach.id, action: "achievement.awarded" } })).toMatchObject({ entityId: athlete.id, diff: { achievement: "fair-play" } });
    expect((await manualAchievements(athlete.id)).map((a) => a.id)).not.toContain(manual.id);
    const auto = await db.achievement.findUniqueOrThrow({ where: { code: "win-1" } });
    expect(await awardAchievement(coach, athlete.id, auto.id)).toMatchObject({ error: { code: "VALIDATION" } });
    expect(await awardAchievement(coach, athlete.id, "нет")).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
});

describe("итоги сбора", () => {
  it("XP за сбор тем, кто был хотя бы на половине отмеченных дней, победителю отдельно", async () => {
    const { coach, event, athlete, booking } = await camp({ days: 3 });
    const [skipper, absent] = [await makeAthlete(), await makeAthlete()];
    const [b2] = [await book(event.id, skipper.id), await book(event.id, absent.id)];
    for (const shift of [-2, -1]) await markAttendance(coach, { bookingId: booking.id, date: day(shift), present: true });
    for (const [shift, present] of [[-2, true], [-1, false], [0, false]] as const) await markAttendance(coach, { bookingId: b2.id, date: day(shift), present });
    const admin = actorOf(await makeUser("ADMIN"));
    expect(await completeEvent(admin, event.id, ["чужой"])).toMatchObject({ error: { code: "VALIDATION" } });
    expect(await completeEvent(admin, event.id, [athlete.id])).toEqual({ ok: true, data: { completed: 1 } });
    const reasons = async (id: string) => (await log(id)).map(([r]) => r);
    expect(await reasons(athlete.id)).toEqual(expect.arrayContaining(["CAMP_COMPLETED", "TOURNAMENT_WIN"]));
    for (const id of [skipper.id, absent.id]) expect(await reasons(id)).not.toContain("CAMP_COMPLETED");
    expect(await db.booking.count({ where: { eventId: event.id, status: "COMPLETED" } })).toBe(3);
    const before = await xpOf(athlete.id);
    expect(await completeEvent(admin, event.id, [athlete.id])).toMatchObject({ error: { code: "CONFLICT" } });
    expect(await xpOf(athlete.id)).toBe(before);
  });
  it("раньше последнего дня итоги не подвести", async () => {
    const { event } = await camp();
    const admin = actorOf(await makeUser("ADMIN"));
    expect(await completeEvent(admin, event.id, [])).toMatchObject({ error: { message: "Подвести итоги можно в последний день или позже" } });
    expect(await completeEvent(admin, "нет", [])).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
});

describe("рабочие списки тренера", () => {
  it("техника, заметки и объявления", async () => {
    const { coach, event, athlete } = await camp();
    const tag = await db.techniqueTag.findFirstOrThrow();
    await rateTechnique(coach, athlete.id, { tagId: tag.id, level: 2 });
    await rateTechnique(coach, athlete.id, { tagId: tag.id, level: 4 });
    expect(await db.athleteTechnique.findMany({ where: { athleteId: athlete.id } })).toMatchObject([{ level: 4, authorId: coach.id }]);
    expect(await rateTechnique(coach, athlete.id, { tagId: "нет", level: 1 })).toMatchObject({ error: { code: "NOT_FOUND" } });
    await addNote(coach, athlete.id, "Работать над входом");
    expect(await listNotes(athlete.id)).toMatchObject([{ body: "Работать над входом", author: { lastName: "Тренеров" } }]);
    expect(await announce(coach, event.id, "Завтра нэ-ваза")).toEqual({ ok: true, data: null });
    expect(await announce(actorOf(await makeCoach()), event.id, "Чужое")).toMatchObject({ error: { code: "FORBIDDEN" } });
    expect((await eventRoster(event.id))!).toMatchObject({ announcements: [{ body: "Завтра нэ-ваза" }], bookings: [{ athlete: { id: athlete.id } }] });
  });
  it("тренер видит своих и участников своих сборов, фильтры работают", async () => {
    const { coach, athlete, event } = await camp();
    const own = await makeAthlete({ coachId: coach.id, age: 14, lastName: "Личный" });
    await makeAthlete();
    const list = async (f: object) => (await coachAthletes(coach, { q: undefined, group: undefined, page: 1, ...f })).items.map((a) => a.id).sort();
    expect(await list({})).toEqual([athlete.id, own.id].sort());
    expect(await list({ q: "личн" })).toEqual([own.id]);
    expect(await list({ group: "U15" })).toEqual([own.id]);
    expect((await coachEvents(coach)).map((e) => e.id)).toEqual([event.id]);
    expect((await coachAthletes(actorOf(await makeUser("ADMIN")), { q: undefined, group: undefined, page: 1 })).total).toBeGreaterThanOrEqual(3);
  });
});
