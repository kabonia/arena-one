import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as health } from "@/app/api/health/route";
import { athleteSummary } from "@/lib/agent/summary";
import { getPrefills } from "@/lib/applications/prefill";
import { getAchievements, getApplicationsFor, getAthleteHeader, getBookings, getChildren, getFacts, getLeaderboard, getMetricSeries, getTechniques, getXpLog, leaderboardEvents } from "@/lib/athletes/queries";
import { summaryAction } from "@/app/(app)/coach/actions";
import { markAttendance, metricsSchema, recordMetrics } from "@/lib/coach/service";
import { getPage } from "@/lib/content/queries";
import { addDays, isoDay, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { getEventBySlug, getEventForApply, listCities, listEvents, publicCoaches, publicStats, upcomingEvents } from "@/lib/events/queries";
import { eventFilterSchema } from "@/lib/events/schema";
import { getPayment } from "@/lib/payments/booking";
import { loginAs } from "@/tests/support/context";
import { actorOf, book, makeApplication, makeAthlete, makeCoach, makeEvent, makeParent, makeUser } from "@/tests/support/factory";
import { unique } from "@/tests/support/unique";

const day = (shift: number) => isoDay(addDays(today(), shift));
/** Свой город: чужие мероприятия параллельных тестов в выборку не попадают. */
const town = () => `Город ${unique()}`;

describe("календарь", () => {
  it("фильтры: тип, группа, пол, категория, цена и даты", async () => {
    const city = town();
    const [camp, cup, girls] = [await makeEvent({ city, price: 45_000, ageGroup: "U18", inDays: 30 }), await makeEvent({ city, type: "TOURNAMENT", days: 1, price: 2_000, inDays: 10 }), await makeEvent({ city, gender: "FEMALE", ageGroup: "U15", price: 20_000, inDays: 90 })];
    await makeEvent({ city, published: false }); await makeEvent({ city, inDays: -30 });
    const live = await makeEvent({ city, inDays: -3, price: 60_000 });
    const find = async (f: object) => (await listEvents(eventFilterSchema.parse({ city, ...f }))).items.map((e) => e.id);
    expect(await find({})).toEqual([live.id, cup.id, camp.id, girls.id]);
    expect(await find({ sort: "price" })).toEqual([cup.id, girls.id, camp.id, live.id]);
    expect(await find({ type: "TOURNAMENT" })).toEqual([cup.id]);
    expect(await find({ group: "U15" })).toEqual([live.id, cup.id, girls.id]);
    expect(await find({ gender: "MALE" })).toEqual([live.id, cup.id, camp.id]);
    expect(await find({ weight: "-38", gender: "MALE" })).toEqual([live.id, cup.id]);
    expect(await find({ priceMax: 20_000 })).toEqual([cup.id, girls.id]);
    expect(await find({ from: day(35), to: day(60) })).toEqual([camp.id]);
    expect(await find({ from: day(50) })).toEqual([girls.id]);
    expect(await listCities()).toContain(city);
  });
  it("страницы по шесть и свободные места", async () => {
    const city = town();
    const events = [];
    for (let i = 0; i < 7; i++) events.push(await makeEvent({ city, inDays: 20 + i, capacity: 2 }));
    await book(events[0]!.id, (await makeAthlete()).id); await book(events[0]!.id, (await makeAthlete()).id, "WAITLIST");
    const first = await listEvents(eventFilterSchema.parse({ city }));
    expect([first.total, first.pages, first.items.length, first.items[0]!.free]).toEqual([7, 2, 6, 1]);
    expect((await listEvents(eventFilterSchema.parse({ city, page: 2 }))).items.map((e) => e.id)).toEqual([events[6]!.id]);
  });
  it("карточка: программа, тренеры, снятое не открывается", async () => {
    const coach = await makeCoach();
    const event = await makeEvent({ days: 2, coachIds: [coach.id] });
    expect(await getEventBySlug(event.slug)).toMatchObject({ id: event.id, free: 20, coaches: [{ id: coach.id, name: "Тимур Тренеров", role: "Тренер" }], program: expect.arrayContaining([expect.objectContaining({ dayNumber: 2 })]) });
    expect((await getEventForApply(event.id))?.slug).toBe(event.slug);
    await db.event.update({ where: { id: event.id }, data: { published: false } });
    expect([await getEventBySlug(event.slug), await getEventForApply(event.id)]).toEqual([null, null]);
  });
  it("главная: ближайшие, цифры и тренеры из базы", async () => {
    const event = await makeEvent({ inDays: 1 });
    const [ok, waiting, blocked] = [await makeCoach(), await makeCoach({ status: "PENDING" }), await makeCoach({ status: "BLOCKED" })];
    expect((await upcomingEvents()).length).toBeLessThanOrEqual(3);
    expect((await upcomingEvents("CAMP")).every((e) => e.type === "CAMP" && e.startDate > day(0))).toBe(true);
    const before = await publicStats();
    await book(event.id, (await makeAthlete()).id);
    expect((await publicStats()).athletes).toBeGreaterThan(before.athletes);
    const ids = (await publicCoaches()).map((c) => c.id);
    expect([ids.includes(ok.id), ids.includes(waiting.id), ids.includes(blocked.id)]).toEqual([true, false, false]);
    expect((await getPage("about")).blocks.length).toBeGreaterThan(0);
  });
});

describe("кабинет", () => {
  it("шапка, графики, техника, история XP", async () => {
    const coach = await makeCoach();
    const athlete = await makeAthlete({ coachId: coach.id });
    const by = actorOf(coach);
    expect(await getAthleteHeader(coach.id)).toBeNull();
    for (const GRIP of [38, 40]) await recordMetrics(by, athlete.id, metricsSchema.parse({ GRIP, WEIGHT: 64.4 }));
    const header = (await getAthleteHeader(athlete.id))!;
    expect(header).toMatchObject({ category: "-66", weightKg: 64.4, coach: "Тимур Тренеров", streak: 1, emergency: { name: "Борцова Анна" } });
    expect(header.xp).toBeGreaterThan(0);
    const series = await getMetricSeries(athlete.id, 7);
    expect(series.find((s) => s.type === "GRIP")!.points.map((p) => p.value)).toEqual([38, 40]);
    expect((await getTechniques(athlete.id)).every((t) => t.level === 0)).toBe(true);
    expect((await getXpLog(athlete.id)).length).toBeGreaterThan(1);
    expect(await getFacts(athlete.id)).toMatchObject({ WEIGHINS: 1, RECORDS: 1 });
    const achievements = await getAchievements(athlete.id);
    expect([!!achievements[0]!.unlockedAt, achievements.at(-1)!.unlockedAt]).toEqual([true, null]);
  });
  it("брони: прошла, идёт, впереди, отменённых нет", async () => {
    const athlete = await makeAthlete();
    const [past, live, next, cancelled] = [await makeEvent({ inDays: -30 }), await makeEvent({ inDays: -2 }), await makeEvent({ inDays: 12 }), await makeEvent({ inDays: 40 })];
    for (const e of [past, live, next]) await book(e.id, athlete.id);
    await book(cancelled.id, athlete.id, "CANCELLED");
    expect((await getBookings(athlete.id)).map((b) => [b.phase, b.daysLeft, b.day, b.length])).toEqual([["past", -30, 31, 10], ["live", -2, 3, 10], ["next", 12, -11, 10]]);
    expect((await leaderboardEvents(athlete.id)).map((e) => e.id)).toEqual([live.id, past.id]);
    const app = await makeApplication(next.id);
    await db.application.update({ where: { id: app.id }, data: { athleteId: athlete.id } });
    expect(await getApplicationsFor(athlete.id)).toMatchObject([{ id: app.id, event: { title: next.title } }]);
  });
  it("лидерборд: только XP этого сбора, равные делят место, удалённых нет", async () => {
    const coach = await makeCoach();
    const event = await makeEvent({ inDays: -2, coachIds: [coach.id] });
    const [a, b, c, gone] = [await makeAthlete({ lastName: "Агеев" }), await makeAthlete({ lastName: "Белов" }), await makeAthlete({ lastName: "Власов" }), await makeAthlete({ deletedAt: new Date() })];
    const seats = [];
    for (const u of [a, b, c, gone]) seats.push(await book(event.id, u.id));
    await db.xpTransaction.create({ data: { userId: c.id, amount: 5000, reason: "CAMP_COMPLETED", refType: "Event", refId: "другой-сбор" } });
    for (const seat of seats.slice(0, 2)) await markAttendance(actorOf(coach), { bookingId: seat.id, date: day(-1), present: true });
    expect((await getLeaderboard(event.id)).map((r) => [r.name, r.xp, r.place])).toEqual([["Артём А.", expect.any(Number), 1], ["Артём Б.", expect.any(Number), 1], ["Артём В.", 0, 3]]);
  });
  it("родитель видит только подтверждённые связи", async () => {
    const [mine, waiting] = [await makeAthlete(), await makeAthlete()];
    const parent = await makeParent(mine.id);
    await db.parentLink.create({ data: { parentId: parent.id, athleteId: waiting.id, status: "PENDING" } });
    expect((await getChildren(parent.id)).map((l) => l.athlete.id)).toEqual([mine.id]);
  });
  it("заявка заполняется из профиля: своя, ребёнка и личного спортсмена", async () => {
    const coach = await makeCoach();
    const athlete = await makeAthlete({ coachId: coach.id });
    const parent = await makeParent(athlete.id);
    const roles = [];
    for (const user of [athlete, parent, coach]) { const [first, ...rest] = await getPrefills(actorOf(user)); expect(rest).toEqual([]); expect(first).toMatchObject({ id: athlete.id, values: { athleteEmail: athlete.email, submitterEmail: user.email, weightKg: 64 } }); roles.push(first!.values.submitterRole); }
    expect(roles).toEqual(["SELF", "PARENT", "COACH"]);
    expect([await getPrefills(null), await getPrefills(actorOf(await makeUser("ADMIN")))]).toEqual([[], []]);
  });
  it("оплата: экран виден своим, денег не берём", async () => {
    const athlete = await makeAthlete();
    const event = await makeEvent({ price: 45_000 });
    const booking = await book(event.id, athlete.id);
    expect(await getPayment(actorOf(await makeParent(athlete.id)), booking.id)).toMatchObject({ booking: { event: { price: 45_000 } }, start: { kind: "unavailable" } });
    expect(await getPayment(actorOf(await makeAthlete()), booking.id)).toBeNull();
    await db.booking.update({ where: { id: booking.id }, data: { status: "WAITLIST" } });
    expect(await getPayment(actorOf(athlete), booking.id)).toBeNull();
  });
});

describe("сводка для тренера", () => {
  const server = setupServer();
  beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
  afterEach(() => { server.resetHandlers(); vi.unstubAllEnvs(); });
  afterAll(() => server.close());

  async function trained() {
    const coach = await makeCoach();
    const event = await makeEvent({ inDays: -2, coachIds: [coach.id] });
    const athlete = await makeAthlete();
    const seat = await book(event.id, athlete.id);
    await markAttendance(actorOf(coach), { bookingId: seat.id, date: day(-1), present: true });
    for (const GRIP of [38, 41]) await recordMetrics(actorOf(coach), athlete.id, metricsSchema.parse({ GRIP, IPPON: 2 }));
    return { coach, athlete };
  }
  it("собирает факты за период", async () => {
    const { coach, athlete } = await trained();
    loginAs(coach);
    const result = await summaryAction(athlete.id, 7);
    const text = result.ok ? result.data.text : "";
    expect(text).toContain("Посещаемость: 1 из 1 дня.");
    expect(text).toMatch(/было 38, стало 41 кг/);
    expect(text).toMatch(/всего 4/);
  });
  it("записей нет: модель не вызываем", async () => expect(await athleteSummary((await makeAthlete()).id, 7)).toEqual({ text: expect.stringMatching(/записей нет|Новых ачивок/), model: expect.any(String) }));
  it.each([
    ["ошибка сервера", () => new HttpResponse(null, { status: 500 })],
    ["придуманные числа", () => HttpResponse.json({ model: "m", choices: [{ message: { content: JSON.stringify({ text: "Хват вырос на 250 %" }) } }], usage: { prompt_tokens: 1, completion_tokens: 1 } })],
  ])("модель подвела (%s): показываем сухие факты", async (_, respond) => {
    const { athlete } = await trained();
    vi.stubEnv("AI_PROVIDER", "openai-compatible"); vi.stubEnv("AI_API_KEY", "test-key"); vi.stubEnv("AI_BASE_URL", "https://llm.test/v1");
    server.use(http.post("https://llm.test/v1/chat/completions", respond));
    const { text } = await athleteSummary(athlete.id, 7);
    expect(text).toMatch(/было 38, стало 41 кг/);
    expect(text).not.toContain("250");
    expect(await db.agentRun.findFirst({ where: { purpose: "ATHLETE_SUMMARY", state: "FAILED" } })).not.toBeNull();
  }, 30_000);
});

describe("состояние сервиса", () => {
  it("база и Redis на месте", async () => { const res = await health(); expect([res.status, await res.json()]).toEqual([200, { database: true, redis: true }]); });
});
