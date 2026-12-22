import "dotenv/config";
import type { MetricType, Prisma } from "@prisma/client";
import { SLOTS, CATALOG } from "@/lib/avatar/catalog";
import { addDays, ageOn, isoDay, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { ACHIEVEMENTS } from "@/lib/gamification/achievements";
import { XP } from "@/lib/gamification/config";
import { saveLoadout, syncProgress } from "@/lib/gamification/progress";
import { AGE_GROUP_CODES, AGE_GROUPS } from "@/lib/judo/age-groups";
import { isBetter, METRICS } from "@/lib/judo/metrics";
import { generateProgram } from "@/lib/judo/program";
import { TECHNIQUES } from "@/lib/judo/techniques";
import { categoriesFor, suggestCategory } from "@/lib/judo/weight";
import { ATHLETES, COACHES, DEMO_PASSWORD, EVENTS, includedFor, MERCH, PAGES } from "@/prisma/seed-data";

const T = today();
const json = (v: unknown) => v as Prisma.InputJsonValue;
const PARENT_NAMES = { MALE: "Сергей", FEMALE: "Анна" } as const;
const pad = (n: number) => String(n).padStart(2, "0");
/** Детерминированный генератор: повторный запуск даёт те же числа. */
function rng(seed: number) {
  let s = seed * 2654435761;
  return () => { s = (s ^ (s << 13)) >>> 0; s = (s ^ (s >>> 17)) >>> 0; s = (s ^ (s << 5)) >>> 0; return s / 2 ** 32; };
}

/** Справочники нужны и в бою: обновляются при каждом запуске. */
async function seedReference() {
  for (const code of AGE_GROUP_CODES) {
    const { min, max } = AGE_GROUPS[code];
    const group = await db.ageGroup.upsert({ where: { code }, create: { code, minAge: min, maxAge: max }, update: { minAge: min, maxAge: max } });
    for (const gender of ["MALE", "FEMALE"] as const) {
      await db.weightCategory.createMany({ data: categoriesFor(code, gender).map((c) => ({ ...c, gender, ageGroupId: group.id })), skipDuplicates: true });
    }
  }
  for (const a of ACHIEVEMENTS) await db.achievement.upsert({ where: { code: a.code }, create: a, update: a });
  for (const i of CATALOG) {
    const data = {
      code: i.code, slot: i.slot.toUpperCase() as Prisma.AvatarItemCreateInput["slot"], name: i.name, rarity: i.rarity.toUpperCase() as Prisma.AvatarItemCreateInput["rarity"],
      unlockRule: i.unlockRule, asset: i.asset, z: i.z, glow: i.glow, alt: i.alt,
    };
    await db.avatarItem.upsert({ where: { code: i.code }, create: data, update: data });
  }
  for (const t of TECHNIQUES) await db.techniqueTag.upsert({ where: { code: t.code }, create: t, update: t });
  for (const [slug, page] of Object.entries(PAGES)) await db.staticPage.upsert({ where: { slug }, create: { slug, title: page.title, blocks: json(page.blocks) }, update: {} });
}

async function seedPeople(passwordHash: string) {
  const base = { passwordHash, status: "ACTIVE" as const };
  const user = (id: string, data: Omit<Prisma.UserUncheckedCreateInput, "id">) => db.user.upsert({ where: { email: data.email }, create: { id, ...data }, update: {} });
  await user("seed-admin", { ...base, email: "admin@arena-one.local", role: "ADMIN", firstName: "Ирина", lastName: "Админ", city: "Сочи" });
  for (const [i, c] of COACHES.entries()) {
    const id = `seed-coach-${i + 1}`;
    await user(id, { ...base, email: i ? `coach${i + 1}@arena-one.local` : "coach@arena-one.local", role: "COACH", firstName: c.first, lastName: c.last, phone: `+7900000010${i}`, city: c.cities[0], status: i === 3 ? "PENDING" : "ACTIVE" });
    await db.coachProfile.upsert({ where: { userId: id }, create: { userId: id, bio: c.bio, disciplines: c.disciplines, cities: c.cities, verified: i !== 3, verifiedById: i !== 3 ? "seed-admin" : null }, update: {} });
  }
  for (const [i, a] of ATHLETES.entries()) {
    const id = `seed-athlete-${pad(i + 1)}`;
    const birthDate = new Date(Date.UTC(T.getUTCFullYear() - a.age, T.getUTCMonth() - 3 - (i % 4), 3 + i));
    if (ageOn(birthDate, T) !== a.age) throw new Error(`Возраст ${a.last} не сошёлся`);
    await user(id, { ...base, email: i ? `athlete${i + 1}@arena-one.local` : "athlete@arena-one.local", role: "ATHLETE", firstName: a.first, lastName: a.last, phone: `+790000002${pad(i)}`, birthDate, city: a.city });
    const group = await db.ageGroup.findUniqueOrThrow({ where: { code: a.group }, include: { categories: { where: { gender: a.gender } } } });
    const cats = group.categories.map((c) => ({ id: c.id, minKg: Number(c.minKg), maxKg: c.maxKg === null ? null : Number(c.maxKg) })).sort((x, y) => (x.maxKg ?? 999) - (y.maxKg ?? 999));
    await db.athleteProfile.upsert({
      where: { userId: id },
      create: {
        userId: id, gender: a.gender, ageGroup: a.group, weightKg: a.weight, weightCategoryId: suggestCategory(a.weight, cats)!.id, rank: a.rank, experienceYears: a.years, club: "Arena One",
        emergencyContactName: `${a.last} ${PARENT_NAMES[a.gender]}`, emergencyContactPhone: `+790000003${pad(i)}`, parentConsentAt: addDays(T, -60), parentConsentName: `${a.last} ${PARENT_NAMES[a.gender]}`, coachId: `seed-coach-${a.coach + 1}`, onboardedAt: addDays(T, -60),
      },
      update: {},
    });
  }
  await user("seed-parent", { ...base, email: "parent@arena-one.local", role: "PARENT", firstName: "Елена", lastName: "Орлова", phone: "+79000000300", city: "Сочи" });
  await db.parentLink.upsert({ where: { parentId_athleteId: { parentId: "seed-parent", athleteId: "seed-athlete-01" } }, create: { parentId: "seed-parent", athleteId: "seed-athlete-01", status: "ACTIVE" }, update: {} });
}

async function seedEvents() {
  for (const [i, e] of EVENTS.entries()) {
    if (await db.event.findUnique({ where: { slug: e.slug } })) continue;
    const start = addDays(T, e.offset);
    await db.event.create({
      data: {
        id: `seed-event-${i + 1}`, slug: e.slug, type: e.type, title: e.title, city: e.city, address: e.address, lat: e.lat, lng: e.lng, startDate: start, endDate: addDays(start, e.days - 1), price: e.price,
        capacity: e.capacity, level: e.level, gender: e.gender, description: e.description, included: includedFor(e.type), coverImage: e.cover, published: true,
        ageGroupId: e.ageGroup ? (await db.ageGroup.findUniqueOrThrow({ where: { code: e.ageGroup } })).id : null,
        program: { create: generateProgram(e.type, e.days) },
        coaches: { create: [0, 1, 2].filter((c) => e.type === "CAMP" || c === i % 3).map((c) => ({ coachId: `seed-coach-${c + 1}`, role: c ? "Тренер" : "Старший тренер" })) },
      },
    });
  }
  await db.announcement.upsert({ where: { id: "seed-ann-1" }, create: { id: "seed-ann-1", eventId: "seed-event-2", authorId: "seed-coach-1", body: "Завтра работаем нэ-ваза. Возьми второе дзюдоги и воду." }, update: {} });
}

type Camp = { id: string; offset: number; days: number; done: boolean };
/** Прошедшие дни двух сборов: осенний закончен, зимний идёт. */
const CAMPS: Camp[] = [{ id: "seed-event-1", offset: EVENTS[0]!.offset, days: 10, done: true }, { id: "seed-event-2", offset: EVENTS[1]!.offset, days: 4, done: false }];
const attends = (index: number, camp: Camp) => camp.done || index % 6 !== 5;
/** Как в lib/coach/service.ts: XP за метрики, внесённые на сборе, идёт в его зачёт. */
const campOn = (index: number, at: Date) =>
  CAMPS.find((c) => attends(index, c) && at >= addDays(T, c.offset) && at < addDays(T, c.offset + c.days))?.id;

type MetricRow = Prisma.MetricCreateManyInput & { id: string; recordedAt: Date; type: MetricType; value: number };
type XpRow = Prisma.XpTransactionCreateManyInput;

/** 8 недель: три тренировочных дня в неделю, взвешивание раз в неделю. На текущем сборе тренер вносит метрики чаще. */
function history(index: number, athleteId: string, coachId: string, weight: number) {
  const rand = rng(index + 11);
  const metrics: MetricRow[] = [];
  const xp: XpRow[] = [];
  const best = new Map<MetricType, number>();
  const form = 0.75 + rand() * 0.4;
  const regular = Array.from({ length: 8 }, (_, week) => [0, 2, 4].map((dow, d) => ({ week, d, date: addDays(T, -56 + week * 7 + dow) }))).flat();
  const live = CAMPS.find((c) => !c.done && attends(index, c));
  const extra = live ? [0, 2, 3].filter((d) => (index * 5 + d) % 4 > 0).map((n) => ({ week: 8, d: 3 + n, date: addDays(T, live.offset + n) })) : [];
  for (const { week, d, date } of [...regular, ...extra].sort((a, b) => a.date.getTime() - b.date.getTime())) {
    const at = new Date(date.getTime() + 8 * 3_600_000);
    const day = isoDay(at);
    const eventId = campOn(index, date);
    const growth = 1 + week * 0.035 + (rand() - 0.5) * 0.08;
    const values: [MetricType, number][] = [
      ["RESTING_PULSE", Math.round(74 - week * 0.9 + (rand() - 0.5) * 6)], ["UCHIKOMI", Math.round((180 * form * growth) / 10) * 10], ["RANDORI_ROUNDS", 2 + Math.round(rand() * 3 * form)],
      ["GRIP", Math.round(weight * 0.52 * form * growth * 2) / 2], ["READINESS", 6 + Math.round(rand() * 3)],
    ];
    if (d === 0) values.push(["WEIGHT", week === 7 ? weight : Math.round((weight - 1.2 + week * 0.15 + (rand() - 0.5) * 0.4) * 10) / 10]);
    if (d === 1) values.push(["NEWAZA_HOLD", Math.min(60, Math.round(16 * form * growth + rand() * 3))]);
    if (d === 2 && week % 2) values.push(["IPPON", rand() > 0.55 ? 1 : 0], ["WAZAARI", Math.round(rand() * 2)], ["SHIDO", Math.round(rand())]);
    for (const [type, value] of values) {
      const id = `seed-m-${athleteId}-${week}-${d}-${type}`;
      metrics.push({ id, athleteId, authorId: coachId, type, value, unit: METRICS[type].unit, recordedAt: at });
      const prev = best.get(type);
      if (prev !== undefined && isBetter(type, value, prev) && ((d === 0 && week % 3 === 2) || (week === 8 && type === "UCHIKOMI"))) xp.push({ userId: athleteId, amount: XP.PERSONAL_RECORD, reason: "PERSONAL_RECORD", refType: "Metric", refId: id, eventId, createdAt: at });
      if (prev === undefined || isBetter(type, value, prev)) best.set(type, value);
    }
    xp.push({ userId: athleteId, amount: XP.METRICS_FILLED, reason: "METRICS_FILLED", refType: "Metric", refId: day, eventId, createdAt: at });
    if (d === 0) xp.push({ userId: athleteId, amount: XP.WEIGH_IN, reason: "WEIGH_IN", refType: "Metric", refId: day, eventId, createdAt: at });
  }
  return { metrics, xp };
}

async function seedProgress() {
  // Даты считаются от дня запуска, поэтому историю пишем только один раз
  if (await db.metric.findFirst({ where: { id: { startsWith: "seed-m-" } } })) return;
  for (const [i, a] of ATHLETES.entries()) {
    const athleteId = `seed-athlete-${pad(i + 1)}`;
    const coachId = `seed-coach-${a.coach + 1}`;
    const { metrics, xp } = history(i, athleteId, coachId, a.weight);
    for (const camp of CAMPS) {
      if (!attends(i, camp)) continue;
      const bookingId = `seed-booking-${camp.id}-${pad(i + 1)}`;
      await db.booking.create({ data: { id: bookingId, eventId: camp.id, athleteId, status: camp.done ? "COMPLETED" : "CONFIRMED" } });
      for (let d = 0; d < camp.days; d++) {
        const date = addDays(T, camp.offset + d);
        const present = (i * 7 + d * 3) % 11 !== 0;
        await db.attendance.create({ data: { bookingId, date, present, authorId: coachId } });
        if (present) xp.push({ userId: athleteId, amount: XP.ATTENDANCE, reason: "ATTENDANCE", refType: "Attendance", refId: `${bookingId}:${isoDay(date)}`, eventId: camp.id, createdAt: date });
      }
      if (camp.done) xp.push({ userId: athleteId, amount: XP.CAMP_COMPLETED, reason: "CAMP_COMPLETED", refType: "Event", refId: camp.id, eventId: camp.id, createdAt: addDays(T, camp.offset + 9) });
      if (camp.done && i % 6 === 0) xp.push({ userId: athleteId, amount: XP.TOURNAMENT_WIN, reason: "TOURNAMENT_WIN", refType: "Event", refId: camp.id, eventId: camp.id, createdAt: addDays(T, camp.offset + 9) });
    }
    await db.metric.createMany({ data: metrics });
    await db.xpTransaction.createMany({ data: xp });
    const tags = await db.techniqueTag.findMany({ orderBy: { code: "asc" } });
    await db.athleteTechnique.createMany({ data: tags.filter((_, t) => (t + i) % 3 !== 0).map((t, n) => ({ athleteId, tagId: t.id, authorId: coachId, level: 1 + ((n + i) % 4) })) });
    await db.$transaction(async (tx) => { await syncProgress(tx, athleteId); await saveLoadout(tx, athleteId); }, { timeout: 30_000 });
  }
}

/** Витрина: у первых спортсменов собраны разные образы из уже открытого. */
async function seedLoadouts() {
  for (let i = 1; i <= ATHLETES.length; i++) {
    const userId = `seed-athlete-${pad(i)}`;
    const owned = (await db.userAvatarItem.findMany({ where: { userId }, include: { item: true } })).map((o) => o.item.code);
    const rand = rng(i + 77);
    const pick = Object.fromEntries(SLOTS.map((slot) => {
      const options = CATALOG.filter((c) => c.slot === slot && owned.includes(c.code) && c.rarity !== "legendary");
      return [slot, options[Math.floor(rand() * options.length)]!.code];
    })) as Record<(typeof SLOTS)[number], string>;
    await db.$transaction((tx) => saveLoadout(tx, userId, pick));
  }
}

async function seedApplications() {
  if (await db.application.findUnique({ where: { id: "seed-app-01" } })) return;
  const statuses = ["NEEDS_REVIEW", "NEEDS_REVIEW", "NEEDS_REVIEW", "AUTO_CONFIRMED", "AUTO_CONFIRMED", "CONFIRMED", "AUTO_WAITLIST", "REJECTED", "NEW", "NEEDS_REVIEW"] as const;
  const people = [["Кравцов", "Илья", "MALE", 14, 57], ["Агаева", "Амина", "FEMALE", 15, 50], ["Шубин", "Роман", "MALE", 13, 47], ["Орлов", "Тимур", "MALE", 16, 71], ["Лебедев", "Арсен", "MALE", 13, 39], ["Мельник", "Глеб", "MALE", 13, 41], ["Дорохов", "Степан", "MALE", 16, 84], ["Лазарев", "Кирилл", "MALE", 19, 78], ["Ильина", "Полина", "FEMALE", 13, 46], ["Сергеев", "Максим", "MALE", 17, 68]] as const;
  const reasons: Record<number, string[]> = {
    0: ["Вес 57 кг не подходит к категории -50: разница больше 3 кг"], 1: ["Разряд не указан, агент распознал его из комментария с уверенностью 0,62"], 2: ["Email уже есть в системе, заявку подал незнакомый человек"],
    7: ["Возраст 19 лет на дату старта: принимаем 13–18 лет"], 9: ["В комментарии вопрос организаторам, нужен ответ человека"],
  };
  for (const [i, [lastName, firstName, gender, age, weightKg]] of people.entries()) {
    const id = `seed-app-${pad(i + 1)}`;
    const status = statuses[i]!;
    const birth = new Date(Date.UTC(T.getUTCFullYear() - age, T.getUTCMonth() - 5, 10));
    const group = age <= 14 ? "U15" : age <= 17 ? "U18" : "U21";
    const mother = `${lastName.replace(/(ов|ев|ин)$/, "$1а")} Анна`;
    const payload = {
      submitterRole: "PARENT", submitterName: mother, submitterPhone: `+7900000040${i}`, submitterEmail: `family${i + 1}@example.com`, lastName, firstName, birthDate: isoDay(birth), gender, city: "Сочи",
      athleteEmail: [3, 4, 5].includes(i) ? (i === 3 ? "athlete@arena-one.local" : `athlete${i - 2}@arena-one.local`) : i === 2 ? "athlete6@arena-one.local" : `young${i + 1}@example.com`,
      weightKg, weightCategory: i === 0 ? "-50" : suggestCategory(weightKg, categoriesFor(group, gender))!.label, rank: i === 1 ? "UNSURE" : "YOUTH_II", experienceYears: 4, club: "СШОР по дзюдо",
      emergencyContactName: mother, emergencyContactPhone: `+7900000040${i}`, consentParent: true, consentData: true,
      ...(i === 1 ? { comment: "Разряд вроде бы второй, но книжку ещё не выдали" } : {}), ...(i === 9 ? { comment: "Можно ли приехать на день позже и жить с братом в одном номере?" } : {}),
    };
    const athleteId = [3, 4, 5].includes(i) ? `seed-athlete-${pad(i - 2)}` : null;
    const createdAt = new Date(T.getTime() - (i + 1) * 5 * 3_600_000);
    const decided = status !== "NEW";
    const field = (value: unknown, confidence: number) => ({ value, confidence });
    await db.application.create({
      data: {
        id, eventId: "seed-event-6", athleteId, formPayload: payload, status, statusReasons: reasons[i] ?? [], normalizedHash: `seed-${id}`, createdAt, decidedAt: decided && status !== "NEEDS_REVIEW" ? new Date(createdAt.getTime() + 9_000) : null,
        extracted: decided ? json({ rank: i === 1 ? field("II", 0.62) : field("YOUTH_II", 0.97), weightKg: field(weightKg, 0.96), experienceYears: field(4, 0.95), club: field("СШОР по дзюдо", 0.95), city: field("Сочи", 0.98), needsHuman: field(i === 9, 0.9) }) : undefined,
        ...(athleteId ? { booking: { create: { eventId: "seed-event-6", athleteId, status: "CONFIRMED" } } } : {}),
        ...(decided ? { runs: { create: { state: "SUCCEEDED", model: "local-rules", startedAt: createdAt, finishedAt: new Date(createdAt.getTime() + 9_000), confidence: i === 1 ? 0.62 : 0.95, reasons: reasons[i] ?? ["Все проверки пройдены"], decision: status === "NEEDS_REVIEW" ? "NEEDS_REVIEW" : status === "REJECTED" ? "AUTO_REJECT" : status === "AUTO_WAITLIST" ? "AUTO_WAITLIST" : "AUTO_CONFIRM" } } } : {}),
      },
    });
  }
}

async function seedMerch() {
  for (const [i, m] of MERCH.entries()) {
    const { sizes, ...data } = m;
    await db.merchProduct.upsert({ where: { slug: m.slug }, create: { ...data, sort: i, variants: { create: sizes.map((size, sort) => ({ id: `seed-size-${m.slug}-${sort + 1}`, size, sort })) } }, update: {} });
  }
}

async function main() {
  await seedReference();
  const demo = process.env.NODE_ENV !== "production" || process.env.SEED_DEMO === "true";
  if (!demo) return console.info("Справочники обновлены. Демо-данные в production не создаются (SEED_DEMO=true, чтобы создать).");
  await seedPeople(await hashPassword(DEMO_PASSWORD));
  await seedEvents();
  const first = !(await db.metric.findFirst({ where: { id: { startsWith: "seed-m-" } } }));
  await seedProgress();
  if (first) await seedLoadouts();
  await seedApplications();
  await seedMerch();
  console.info("Сид готов.");
}

await main().finally(() => db.$disconnect());
