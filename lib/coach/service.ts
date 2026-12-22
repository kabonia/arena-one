import "server-only";
import type { MetricType } from "@prisma/client";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { assignedTo, type Actor } from "@/lib/auth/guards";
import { addDays, dateOnly, isoDay, today } from "@/lib/dates";
import { db, type Tx } from "@/lib/db";
import { METRICS_PER_DAY } from "@/lib/gamification/config";
import { awardFact, grantAchievement, lockAthlete, reverseFact, syncProgress } from "@/lib/gamification/progress";
import { isBetter, METRIC_TYPES, METRICS, RECORD_METRICS } from "@/lib/judo/metrics";
import { resolveCategoryId } from "@/lib/judo/category-store";
import { pageField, pagesOf, searchField, skipTake } from "@/lib/paging";
import { fail, ok, type Result } from "@/lib/result";

const TX = { timeout: 20_000 };

/** Сбор, который идёт у спортсмена в этот день: к нему привязываем XP для лидерборда. */
const liveEventId = async (tx: Tx, athleteId: string, day: Date) =>
  (await tx.booking.findFirst({ where: { athleteId, status: { in: ["CONFIRMED", "COMPLETED"] }, event: { startDate: { lte: day }, endDate: { gte: day } } } }))?.eventId ?? null;

const metricValue = (type: MetricType) => z.coerce.number({ error: "Введите число" }).min(METRICS[type].min, `Не меньше ${METRICS[type].min}`).max(METRICS[type].max, `Не больше ${METRICS[type].max}`).optional();
export const metricsSchema = z.object({
  ...(Object.fromEntries(METRIC_TYPES.map((t) => [t, metricValue(t)])) as Record<MetricType, ReturnType<typeof metricValue>>),
  note: z.string().trim().max(300).optional(),
}).refine((v) => METRIC_TYPES.some((t) => v[t] !== undefined), { message: "Заполните хотя бы один показатель" });

async function best(tx: Tx, athleteId: string, type: MetricType, exceptId?: string): Promise<number | null> {
  const row = await tx.metric.aggregate({ where: { athleteId, type, correctedBy: null, ...(exceptId ? { id: { not: exceptId } } : {}) }, _max: { value: true }, _min: { value: true } });
  const v = METRICS[type].better === "down" ? row._min.value : row._max.value;
  return v === null ? null : Number(v);
}

type NewMetric = { athleteId: string; authorId: string; type: MetricType; value: number; recordedAt: Date; note?: string; correctsId?: string };
async function insertMetric(tx: Tx, m: NewMetric, eventId: string | null) {
  const previous = RECORD_METRICS.includes(m.type) ? await best(tx, m.athleteId, m.type, m.correctsId) : null;
  const row = await tx.metric.create({ data: { ...m, unit: METRICS[m.type].unit } });
  const record = previous !== null && isBetter(m.type, m.value, previous);
  if (record) await awardFact(tx, { userId: m.athleteId, reason: "PERSONAL_RECORD", refType: "Metric", refId: row.id, eventId });
  return record;
}

async function applyWeight(tx: Tx, athleteId: string, weight: number) {
  const profile = await tx.athleteProfile.findUniqueOrThrow({ where: { userId: athleteId } });
  await tx.athleteProfile.update({ where: { userId: athleteId }, data: { weightKg: weight, weightCategoryId: profile.ageGroup ? await resolveCategoryId(tx, profile.ageGroup, profile.gender, weight) : null } });
}

export async function recordMetrics(actor: Actor, athleteId: string, input: z.output<typeof metricsSchema>): Promise<Result<{ records: MetricType[]; unlocked: string[] }>> {
  const now = new Date();
  const day = isoDay(now);
  return db.$transaction(async (tx) => {
    await lockAthlete(tx, athleteId);
    const eventId = await liveEventId(tx, athleteId, today(now));
    const records: MetricType[] = [];
    for (const type of METRIC_TYPES) {
      const value = input[type];
      if (value === undefined) continue;
      if (await insertMetric(tx, { athleteId, authorId: actor.id, type, value, recordedAt: now, note: input.note }, eventId)) records.push(type);
    }
    if (input.WEIGHT !== undefined) {
      await applyWeight(tx, athleteId, input.WEIGHT);
      await awardFact(tx, { userId: athleteId, reason: "WEIGH_IN", refType: "Metric", refId: day, eventId });
    }
    const start = new Date(`${day}T00:00:00+03:00`);
    const types = await tx.metric.findMany({ where: { athleteId, correctedBy: null, recordedAt: { gte: start, lt: addDays(start, 1) } }, distinct: ["type"], select: { type: true } });
    if (types.length >= METRICS_PER_DAY) await awardFact(tx, { userId: athleteId, reason: "METRICS_FILLED", refType: "Metric", refId: day, eventId });
    const { unlocked } = await syncProgress(tx, athleteId);
    return ok({ records, unlocked });
  }, TX);
}

export const correctionSchema = z.object({ metricId: z.string().min(1), value: z.coerce.number({ error: "Введите число" }) });
/** Старая запись остаётся в истории, новая её перекрывает. Рекорд по ошибочному числу снимается. */
export async function correctMetric(actor: Actor, athleteId: string, input: z.output<typeof correctionSchema>): Promise<Result<null>> {
  return db.$transaction(async (tx) => {
    await lockAthlete(tx, athleteId);
    const old = await tx.metric.findFirst({ where: { id: input.metricId, athleteId }, include: { correctedBy: true } });
    if (!old) return fail("NOT_FOUND", "Запись не найдена");
    if (old.correctedBy) return fail("CONFLICT", "Эту запись уже исправили. Обновите страницу.");
    const spec = METRICS[old.type];
    if (input.value < spec.min || input.value > spec.max) return fail("VALIDATION", "Проверьте число", { value: `От ${spec.min} до ${spec.max}` });
    await reverseFact(tx, athleteId, "PERSONAL_RECORD", old.id);
    await insertMetric(tx, { athleteId, authorId: actor.id, type: old.type, value: input.value, recordedAt: old.recordedAt, note: old.note ?? undefined, correctsId: old.id }, await liveEventId(tx, athleteId, today(old.recordedAt)));
    if (old.type === "WEIGHT") {
      const latest = await tx.metric.findFirst({ where: { athleteId, type: "WEIGHT", correctedBy: null }, orderBy: { recordedAt: "desc" } });
      if (latest) await applyWeight(tx, athleteId, Number(latest.value));
    }
    await audit(tx, { actorId: actor.id, actorRole: actor.role, action: "metric.corrected", entity: "Metric", entityId: old.id, diff: { value: [Number(old.value), input.value] } });
    await syncProgress(tx, athleteId);
    return ok(null);
  }, TX);
}

export const attendanceSchema = z.object({ bookingId: z.string().min(1), date: z.iso.date(), present: z.enum(["true", "false"]).transform((v) => v === "true") });
export async function markAttendance(actor: Actor, input: z.output<typeof attendanceSchema>): Promise<Result<{ present: boolean }>> {
  const booking = await db.booking.findUnique({ where: { id: input.bookingId }, include: { event: { include: { coaches: true } }, athlete: { include: { athleteProfile: true } } } });
  if (!booking || !["CONFIRMED", "COMPLETED"].includes(booking.status)) return fail("NOT_FOUND", "Спортсмена нет в списке участников");
  const allowed = actor.role === "ADMIN" || booking.event.coaches.some((c) => c.coachId === actor.id) || booking.athlete.athleteProfile?.coachId === actor.id;
  if (!allowed) return fail("FORBIDDEN", "Это не ваш спортсмен");
  const date = dateOnly(input.date);
  if (date < booking.event.startDate || date > booking.event.endDate) return fail("VALIDATION", "Дата вне сбора");
  if (date > today()) return fail("VALIDATION", "Этот день ещё не наступил");
  await db.$transaction(async (tx) => {
    await lockAthlete(tx, booking.athleteId);
    await tx.attendance.upsert({ where: { bookingId_date: { bookingId: booking.id, date } }, create: { bookingId: booking.id, date, present: input.present, authorId: actor.id }, update: { present: input.present, authorId: actor.id } });
    const refId = `${booking.id}:${input.date}`;
    if (input.present) await awardFact(tx, { userId: booking.athleteId, reason: "ATTENDANCE", refType: "Attendance", refId, eventId: booking.eventId });
    else await reverseFact(tx, booking.athleteId, "ATTENDANCE", refId);
    await syncProgress(tx, booking.athleteId);
  }, TX);
  return ok({ present: input.present });
}

export const techniqueSchema = z.object({ tagId: z.string().min(1), level: z.coerce.number().int().min(1).max(5) });
export async function rateTechnique(actor: Actor, athleteId: string, { tagId, level }: z.output<typeof techniqueSchema>): Promise<Result<null>> {
  if (!(await db.techniqueTag.findUnique({ where: { id: tagId } }))) return fail("NOT_FOUND", "Приём не найден");
  await db.athleteTechnique.upsert({ where: { athleteId_tagId: { athleteId, tagId } }, create: { athleteId, tagId, level, authorId: actor.id }, update: { level, authorId: actor.id } });
  return ok(null);
}

export const noteSchema = z.object({ body: z.string({ error: "Напишите заметку" }).trim().min(1, "Напишите заметку").max(1000, "До 1000 символов") });
export async function addNote(actor: Actor, athleteId: string, body: string): Promise<Result<null>> {
  await db.coachNote.create({ data: { athleteId, authorId: actor.id, body } });
  return ok(null);
}

export const awardSchema = z.object({ achievementId: z.string({ error: "Выберите ачивку" }).min(1, "Выберите ачивку") });
export async function awardAchievement(actor: Actor, athleteId: string, achievementId: string): Promise<Result<{ title: string }>> {
  const achievement = await db.achievement.findUnique({ where: { id: achievementId } });
  if (!achievement) return fail("NOT_FOUND", "Ачивка не найдена");
  // Автоматические ачивки держатся на фактах, руками их не выдаём
  if (Array.isArray(achievement.unlockRule) && achievement.unlockRule.length) return fail("VALIDATION", "Эта ачивка открывается сама", { achievementId: "Открывается по результатам" });
  return db.$transaction(async (tx) => {
    await lockAthlete(tx, athleteId);
    const granted = await grantAchievement(tx, athleteId, achievement, actor.id, await liveEventId(tx, athleteId, today()));
    if (!granted) return fail("CONFLICT", "Эта ачивка уже есть у спортсмена");
    await audit(tx, { actorId: actor.id, actorRole: actor.role, action: "achievement.awarded", entity: "User", entityId: athleteId, diff: { achievement: achievement.code } });
    await syncProgress(tx, athleteId);
    return ok({ title: achievement.title });
  }, TX);
}

export const announcementSchema = z.object({ body: z.string({ error: "Напишите текст" }).trim().min(1, "Напишите текст").max(1000, "До 1000 символов") });
export async function announce(actor: Actor, eventId: string, body: string): Promise<Result<null>> {
  if (!(await ownsEvent(actor, eventId))) return fail("FORBIDDEN", "Это не ваш сбор");
  await db.announcement.create({ data: { eventId, authorId: actor.id, body } });
  return ok(null);
}

export const ownsEvent = async (actor: Pick<Actor, "id" | "role">, eventId: string) =>
  actor.role === "ADMIN" || !!(await db.eventCoach.findUnique({ where: { eventId_coachId: { eventId, coachId: actor.id } } }));

export const coachEvents = (actor: Actor) =>
  db.event.findMany({ where: { deletedAt: null, ...(actor.role === "ADMIN" ? {} : { coaches: { some: { coachId: actor.id } } }) }, orderBy: { startDate: "desc" }, take: 30, include: { _count: { select: { bookings: { where: { status: { in: ["CONFIRMED", "COMPLETED"] } } } } } } });

export async function eventRoster(eventId: string) {
  return db.event.findUnique({
    where: { id: eventId },
    include: { announcements: { orderBy: { createdAt: "desc" }, take: 10, include: { author: { select: { firstName: true, lastName: true } } } }, bookings: { where: { status: { in: ["CONFIRMED", "COMPLETED"] }, athlete: { deletedAt: null } }, orderBy: { athlete: { lastName: "asc" } }, include: { attendance: true, athlete: { select: { id: true, firstName: true, lastName: true, athleteProfile: { include: { weightCategory: true } } } } } } },
  });
}

export const athleteFilterSchema = z.object({ q: searchField, group: z.enum(["U15", "U18", "U21"]).optional().catch(undefined), page: pageField });
export async function coachAthletes(actor: Actor, f: z.output<typeof athleteFilterSchema>) {
  const base = actor.role === "ADMIN" ? { role: "ATHLETE" as const, deletedAt: null } : assignedTo(actor.id);
  const where = { AND: [base, ...(f.q ? [{ OR: [{ lastName: { contains: f.q, mode: "insensitive" as const } }, { firstName: { contains: f.q, mode: "insensitive" as const } }] }] : []), ...(f.group ? [{ athleteProfile: { ageGroup: f.group } }] : [])] };
  const [items, total] = await Promise.all([db.user.findMany({ where, orderBy: [{ lastName: "asc" }, { firstName: "asc" }], ...skipTake(f.page), include: { athleteProfile: { include: { weightCategory: true } } } }), db.user.count({ where })]);
  return { items, total, pages: pagesOf(total) };
}

export const recentMetrics = (athleteId: string) =>
  db.metric.findMany({ where: { athleteId, correctedBy: null }, orderBy: [{ recordedAt: "desc" }, { type: "asc" }], take: 12, include: { author: { select: { firstName: true, lastName: true } } } });
export const listNotes = (athleteId: string) =>
  db.coachNote.findMany({ where: { athleteId }, orderBy: { createdAt: "desc" }, take: 20, include: { author: { select: { firstName: true, lastName: true } } } });
export const manualAchievements = async (athleteId: string) =>
  db.achievement.findMany({ where: { unlockRule: { equals: [] }, users: { none: { userId: athleteId } } }, orderBy: { title: "asc" }, select: { id: true, title: true, description: true } });
