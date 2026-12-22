import "server-only";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { squash, transliterate } from "@/lib/agent/normalize";
import { audit, diffOf } from "@/lib/audit";
import type { Actor } from "@/lib/auth/guards";
import { dateOnly, daysBetween, today } from "@/lib/dates";
import { db, type Tx } from "@/lib/db";
import { TAKEN } from "@/lib/events/queries";
import { awardFact, lockAthlete, syncProgress } from "@/lib/gamification/progress";
import { generateProgram, PROGRAM_KIND_LABELS } from "@/lib/judo/program";
import { pageField, pagesOf, searchField, skipTake } from "@/lib/paging";
import { fail, ok, type Result } from "@/lib/result";

const COVERS = ["mountains", "peak", "sea", "tatami", "arena", "belt"].map((c) => `/covers/${c}.webp`);
const COVER_LABELS: Record<string, string> = { mountains: "Горы", peak: "Вершина", sea: "Море", tatami: "Татами", arena: "Арена", belt: "Пояс" };
export const COVER_OPTIONS = Object.entries(COVER_LABELS).map(([code, label]) => ({ value: `/covers/${code}.webp`, label }));

const req = (label: string, max = 200) => z.string({ error: `${label}: заполните` }).trim().min(1, `${label}: заполните`).max(max);
const int = (label: string, min: number, max: number) => z.coerce.number({ error: `${label}: число` }).int(`${label}: целое число`).min(min, `${label}: не меньше ${min}`).max(max, `${label}: слишком много`);
export const eventSchema = z.object({
  type: z.enum(["CAMP", "TOURNAMENT", "SEMINAR", "CERTIFICATION"]), title: req("Название", 120), city: req("Город", 60), address: req("Адрес"),
  lat: z.coerce.number().min(-90).max(90).optional(), lng: z.coerce.number().min(-180).max(180).optional(),
  startDate: z.iso.date("Укажите дату старта"), endDate: z.iso.date("Укажите дату окончания"), price: int("Цена", 0, 10_000_000), lodgingPrice: int("Проживание", 0, 10_000_000).optional(), capacity: int("Места", 1, 2000),
  level: req("Уровень", 60), ageGroup: z.enum(["U15", "U18", "U21"]).optional(), gender: z.enum(["ANY", "MALE", "FEMALE"]), description: req("Описание", 3000),
  included: z.string({ error: "Что входит: заполните" }).transform((v) => v.split("\n").map(squash).filter(Boolean)).pipe(z.array(z.string().max(100)).min(1, "Что входит: хотя бы один пункт").max(20)),
  coverImage: z.enum(COVERS as [string, ...string[]], { error: "Выберите обложку" }),
  coachIds: z.union([z.string(), z.array(z.string())]).optional().transform((v) => (v ? [v].flat() : [])),
}).refine((v) => v.endDate >= v.startDate, { path: ["endDate"], message: "Окончание раньше старта" })
  .refine((v) => v.type !== "CAMP" || daysBetween(dateOnly(v.startDate), dateOnly(v.endDate)) < 31, { path: ["endDate"], message: "Сбор длиннее месяца, проверьте даты" });

const slugify = (title: string) => transliterate(title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "event";

async function uniqueSlug(tx: Tx, base: string) {
  const taken = new Set((await tx.event.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } })).map((e) => e.slug));
  for (let n = 1; ; n++) { const slug = n === 1 ? base : `${base}-${n}`; if (!taken.has(slug)) return slug; }
}

export async function saveEvent(actor: Actor, id: string | null, input: z.output<typeof eventSchema>): Promise<Result<{ id: string }>> {
  const { ageGroup, coachIds, startDate, endDate, ...rest } = input;
  return db.$transaction(async (tx) => {
    const before = id ? await tx.event.findFirst({ where: { id, deletedAt: null }, include: { coaches: true } }) : null;
    if (id && !before) return fail("NOT_FOUND", "Мероприятие не найдено");
    if (id) {
      const taken = await tx.booking.count({ where: { eventId: id, status: { in: [...TAKEN] } } });
      if (input.capacity < taken) return fail("VALIDATION", "Проверьте поля формы", { capacity: `Уже подтверждено ${taken}, меньше сделать нельзя` });
    }
    const coaches = await tx.user.findMany({ where: { id: { in: coachIds }, role: "COACH", status: "ACTIVE", deletedAt: null }, select: { id: true } });
    if (coaches.length !== coachIds.length) return fail("VALIDATION", "Проверьте поля формы", { coachIds: "Один из тренеров недоступен" });
    const data = {
      ...rest, lat: rest.lat ?? null, lng: rest.lng ?? null, lodgingPrice: rest.lodgingPrice ?? null, startDate: dateOnly(startDate), endDate: dateOnly(endDate),
      ageGroupId: ageGroup ? (await tx.ageGroup.findUniqueOrThrow({ where: { code: ageGroup } })).id : null,
    };
    const days = daysBetween(data.startDate, data.endDate) + 1;
    const event = before
      ? await tx.event.update({ where: { id: before.id }, data })
      : await tx.event.create({ data: { ...data, slug: await uniqueSlug(tx, slugify(input.title)), program: { create: generateProgram(input.type, days) } } });
    // Дни за пределами новых дат не нужны, остальную программу не трогаем
    if (before) await tx.eventProgramItem.deleteMany({ where: { eventId: event.id, dayNumber: { gt: days } } });
    const roles = new Map(before?.coaches.map((c) => [c.coachId, c.role]) ?? []);
    await tx.eventCoach.deleteMany({ where: { eventId: event.id } });
    await tx.eventCoach.createMany({ data: coachIds.map((coachId, i) => ({ eventId: event.id, coachId, role: roles.get(coachId) ?? (i ? "Тренер" : "Старший тренер") })) });
    await audit(tx, { actorId: actor.id, actorRole: actor.role, action: before ? "event.updated" : "event.created", entity: "Event", entityId: event.id, diff: diffOf(before ? { ...before, coachIds: before.coaches.map((c) => c.coachId).sort() } : {}, { ...data, coachIds: [...coachIds].sort() }) });
    return ok({ id: event.id });
  });
}

export const bulkSchema = z.object({ op: z.enum(["publish", "unpublish", "delete"], { error: "Выберите действие" }), ids: z.union([z.string(), z.array(z.string())], { error: "Отметьте мероприятия" }).transform((v) => [v].flat()).pipe(z.array(z.string()).min(1).max(50)) });
export type EventOp = z.output<typeof bulkSchema>["op"];
export const EVENT_OPS: Record<EventOp, string> = { publish: "Опубликовать", unpublish: "Снять с публикации", delete: "Удалить" };
export const EVENT_DONE: Record<EventOp, string> = { publish: "Опубликовано, уже в календаре", unpublish: "Снято с публикации", delete: "Удалено" };

export const previewEvents = (ids: string[]) =>
  db.event.findMany({ where: { id: { in: ids }, deletedAt: null }, orderBy: { startDate: "asc" }, include: { _count: { select: { bookings: { where: { status: { in: [...TAKEN] } } } } } } });

export async function applyToEvents(actor: Actor, { op, ids }: z.output<typeof bulkSchema>): Promise<Result<{ count: number }>> {
  return db.$transaction(async (tx) => {
    const events = await tx.event.findMany({
      where: { id: { in: ids }, deletedAt: null },
      include: { _count: { select: { bookings: { where: { status: { in: ["CONFIRMED", "WAITLIST"] } } }, applications: { where: { status: { in: ["NEW", "PROCESSING", "NEEDS_REVIEW"] } } } } } },
    });
    const busy = op === "delete" ? events.find((e) => e.endDate >= today() && (e._count.bookings || e._count.applications)) : undefined;
    if (busy) return fail("CONFLICT", `«${busy.title}»: есть участники, лист ожидания или неразобранные заявки. Сначала отклоните их с причиной.`);
    const data = op === "delete" ? { deletedAt: new Date(), published: false } : { published: op === "publish" };
    for (const e of events) {
      await tx.event.update({ where: { id: e.id }, data });
      await audit(tx, { actorId: actor.id, actorRole: actor.role, action: `event.${op}`, entity: "Event", entityId: e.id, diff: diffOf(e, data) });
    }
    return ok({ count: events.length });
  });
}

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Время вида 09:30");
export const programSchema = z.object({ itemId: z.string().optional(), dayNumber: z.coerce.number({ error: "Укажите день" }).int().min(1), timeStart: time, timeEnd: time, title: req("Название", 100), description: z.string().trim().max(300).optional(), kind: z.enum(Object.keys(PROGRAM_KIND_LABELS) as [keyof typeof PROGRAM_KIND_LABELS]) })
  .refine((v) => v.timeEnd > v.timeStart, { path: ["timeEnd"], message: "Окончание раньше начала" });

export async function saveProgramItem(actor: Actor, eventId: string, { itemId, ...data }: z.output<typeof programSchema>): Promise<Result<null>> {
  const event = await db.event.findFirst({ where: { id: eventId, deletedAt: null } });
  if (!event) return fail("NOT_FOUND", "Мероприятие не найдено");
  const days = daysBetween(event.startDate, event.endDate) + 1;
  if (data.dayNumber > days) return fail("VALIDATION", "Проверьте поля формы", { dayNumber: `В мероприятии ${days} дн.` });
  const row = { ...data, description: data.description ?? null };
  return db.$transaction(async (tx) => {
    const before = itemId ? await tx.eventProgramItem.findFirst({ where: { id: itemId, eventId } }) : null;
    if (itemId && !before) return fail("NOT_FOUND", "Пункт программы не найден");
    if (before) await tx.eventProgramItem.update({ where: { id: before.id }, data: row });
    else await tx.eventProgramItem.create({ data: { ...row, eventId } });
    await audit(tx, { actorId: actor.id, actorRole: actor.role, action: "event.program", entity: "Event", entityId: eventId, diff: diffOf(before ?? {}, row) });
    return ok(null);
  });
}

export async function deleteProgramItem(actor: Actor, eventId: string, itemId: string): Promise<Result<null>> {
  const { count } = await db.eventProgramItem.deleteMany({ where: { id: itemId, eventId } });
  if (!count) return fail("NOT_FOUND", "Пункт программы не найден");
  await audit(db, { actorId: actor.id, actorRole: actor.role, action: "event.program-removed", entity: "Event", entityId: eventId, diff: { itemId } });
  return ok(null);
}

export const completeSchema = z.object({ winnerIds: z.union([z.string(), z.array(z.string())]).optional().transform((v) => (v ? [v].flat() : [])) });
/** Итоги: сбор завершён у тех, кто был хотя бы на половине отмеченных дней. Победители получают свой факт. */
export async function completeEvent(actor: Actor, eventId: string, winnerIds: string[]): Promise<Result<{ completed: number }>> {
  const event = await db.event.findFirst({ where: { id: eventId, deletedAt: null }, include: { bookings: { where: { status: "CONFIRMED" }, include: { attendance: true } } } });
  if (!event) return fail("NOT_FOUND", "Мероприятие не найдено");
  if (event.endDate > today()) return fail("CONFLICT", "Подвести итоги можно в последний день или позже");
  if (!event.bookings.length) return fail("CONFLICT", "Нет участников без итогов");
  const strangers = winnerIds.filter((w) => !event.bookings.some((b) => b.athleteId === w));
  if (strangers.length) return fail("VALIDATION", "Победитель должен быть участником");
  let completed = 0;
  for (const b of event.bookings) {
    const present = b.attendance.filter((a) => a.present).length;
    const finished = present > 0 && present * 2 >= b.attendance.length;
    await db.$transaction(async (tx) => {
      await lockAthlete(tx, b.athleteId);
      await tx.booking.update({ where: { id: b.id }, data: { status: "COMPLETED" } });
      if (finished && event.type === "CAMP") await awardFact(tx, { userId: b.athleteId, reason: "CAMP_COMPLETED", refType: "Event", refId: eventId, eventId });
      if (winnerIds.includes(b.athleteId)) await awardFact(tx, { userId: b.athleteId, reason: "TOURNAMENT_WIN", refType: "Event", refId: eventId, eventId });
      await syncProgress(tx, b.athleteId);
    }, { timeout: 20_000 });
    if (finished) completed++;
  }
  await audit(db, { actorId: actor.id, actorRole: actor.role, action: "event.completed", entity: "Event", entityId: eventId, diff: { completed, winnerIds } });
  return ok({ completed });
}

export const eventListSchema = z.object({ q: searchField, state: z.enum(["all", "published", "draft"]).catch("all"), sort: z.enum(["new", "old"]).catch("new"), page: pageField });
export async function listAdminEvents(f: z.output<typeof eventListSchema>) {
  const where: Prisma.EventWhereInput = { deletedAt: null, ...(f.state === "all" ? {} : { published: f.state === "published" }), ...(f.q ? { OR: [{ title: { contains: f.q, mode: "insensitive" } }, { city: { contains: f.q, mode: "insensitive" } }] } : {}) };
  const [items, total] = await Promise.all([
    db.event.findMany({ where, orderBy: { startDate: f.sort === "new" ? "desc" : "asc" }, ...skipTake(f.page), include: { _count: { select: { bookings: { where: { status: { in: [...TAKEN] } } }, applications: { where: { status: "NEEDS_REVIEW" } } } } } }),
    db.event.count({ where }),
  ]);
  return { items, total, pages: pagesOf(total) };
}
export const getAdminEvent = (id: string) =>
  db.event.findFirst({ where: { id, deletedAt: null }, include: { ageGroup: true, coaches: true, program: { orderBy: [{ dayNumber: "asc" }, { timeStart: "asc" }] }, bookings: { where: { status: { in: ["CONFIRMED", "COMPLETED", "WAITLIST"] } }, include: { athlete: { select: { id: true, firstName: true, lastName: true } } }, orderBy: { athlete: { lastName: "asc" } } } } });
export const activeCoaches = () => db.user.findMany({ where: { role: "COACH", status: "ACTIVE", deletedAt: null }, orderBy: { lastName: "asc" }, select: { id: true, firstName: true, lastName: true } });
