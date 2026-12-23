import "server-only";
import type { Gender, MetricType } from "@prisma/client";
import { catalogItem, DEFAULT_LOADOUT, SLOTS, type Loadout } from "@/lib/avatar/catalog";
import { findLook, type Avatar } from "@/lib/avatar/looks";
import { addDays, daysBetween, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { shortName } from "@/lib/format";
import { levelProgress } from "@/lib/gamification/levels";
import { unlockRuleSchema } from "@/lib/gamification/rules";
import { collectFacts } from "@/lib/gamification/progress";
import { METRIC_TYPES, METRICS } from "@/lib/judo/metrics";

const configInclude = Object.fromEntries(SLOTS.map((s) => [s, { select: { code: true } }])) as Record<(typeof SLOTS)[number], { select: { code: true } }>;
type ConfigRow = Record<(typeof SLOTS)[number], { code: string }>;
const toLoadout = (c: ConfigRow | null | undefined): Loadout => (c ? (Object.fromEntries(SLOTS.map((s) => [s, c[s].code])) as Loadout) : DEFAULT_LOADOUT);

export async function getAvatar(userId: string): Promise<Avatar> {
  const config = await db.avatarConfig.findUnique({ where: { userId }, include: configInclude });
  return { loadout: toLoadout(config), look: findLook(config?.look)?.code ?? null };
}
export const getAthleteGender = async (userId: string): Promise<Gender> => (await db.athleteProfile.findUniqueOrThrow({ where: { userId }, select: { gender: true } })).gender;
export const getLoadout = async (userId: string) => (await getAvatar(userId)).loadout;

export async function getAthleteHeader(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId, role: "ATHLETE" }, include: { athleteProfile: { include: { weightCategory: true, coach: { select: { firstName: true, lastName: true } } } } } });
  if (!user?.athleteProfile) return null;
  const { athleteProfile: p } = user;
  return {
    id: user.id, firstName: user.firstName, lastName: user.lastName, birthDate: user.birthDate, city: user.city, club: p.club, rank: p.rank, experienceYears: p.experienceYears, ageGroup: p.ageGroup,
    weightKg: p.weightKg ? Number(p.weightKg) : null, category: p.weightCategory?.label ?? null, coach: p.coach ? `${p.coach.firstName} ${p.coach.lastName}` : null,
    emergency: p.emergencyContactName ? { name: p.emergencyContactName, phone: p.emergencyContactPhone } : null,
    streak: p.lastActivityAt && daysBetween(p.lastActivityAt, new Date()) <= 1 ? p.streakDays : 0, bestStreak: p.bestStreakDays, xp: p.xp, ...levelProgress(p.xp),
  };
}
export type AthleteHeader = NonNullable<Awaited<ReturnType<typeof getAthleteHeader>>>;

export type Series = { type: MetricType; label: string; unit: string; better: "up" | "down" | "none"; points: { id: string; at: string; value: number }[] };
export async function getMetricSeries(athleteId: string, days = 90): Promise<Series[]> {
  const rows = await db.metric.findMany({ where: { athleteId, correctedBy: null, recordedAt: { gte: addDays(new Date(), -days) } }, orderBy: { recordedAt: "asc" }, select: { id: true, type: true, value: true, recordedAt: true } });
  return METRIC_TYPES.map((type) => ({ type, label: METRICS[type].label, unit: METRICS[type].unit, better: METRICS[type].better, points: rows.filter((r) => r.type === type).map((r) => ({ id: r.id, at: r.recordedAt.toISOString(), value: Number(r.value) })) })).filter((s) => s.points.length);
}

export async function getBookings(athleteId: string) {
  const rows = await db.booking.findMany({
    where: { athleteId, status: { not: "CANCELLED" } }, orderBy: { event: { startDate: "asc" } },
    include: { attendance: { orderBy: { date: "asc" } }, event: { include: { program: { orderBy: [{ dayNumber: "asc" }, { timeStart: "asc" }] }, announcements: { orderBy: { createdAt: "desc" }, take: 5, include: { author: { select: { firstName: true, lastName: true } } } } } } },
  });
  const now = today();
  return rows.map((b) => ({ ...b, phase: b.event.endDate < now ? ("past" as const) : b.event.startDate <= now ? ("live" as const) : ("next" as const), daysLeft: daysBetween(now, b.event.startDate), day: daysBetween(b.event.startDate, now) + 1, length: daysBetween(b.event.startDate, b.event.endDate) + 1 }));
}
export type BookingView = Awaited<ReturnType<typeof getBookings>>[number];

export const getApplicationsFor = (athleteId: string) =>
  db.application.findMany({ where: { athleteId }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, status: true, statusReasons: true, createdAt: true, event: { select: { title: true, startDate: true, endDate: true, slug: true } } } });

export async function getAchievements(userId: string) {
  const [all, owned] = await Promise.all([db.achievement.findMany(), db.userAchievement.findMany({ where: { userId } })]);
  const at = new Map(owned.map((o) => [o.achievementId, o.unlockedAt]));
  const order = { LEGENDARY: 3, EPIC: 2, RARE: 1, BASE: 0 };
  return all.map((a) => ({ id: a.id, code: a.code, title: a.title, description: a.description, icon: a.icon, rarity: a.rarity, xpReward: a.xpReward, rule: unlockRuleSchema.parse(a.unlockRule), unlockedAt: at.get(a.id) ?? null }))
    .sort((a, b) => Number(!!b.unlockedAt) - Number(!!a.unlockedAt) || order[a.rarity] - order[b.rarity] || a.title.localeCompare(b.title, "ru"));
}
export type AchievementView = Awaited<ReturnType<typeof getAchievements>>[number];

export const getTechniques = async (athleteId: string) =>
  (await db.techniqueTag.findMany({ orderBy: [{ group: "desc" }, { name: "asc" }], include: { marks: { where: { athleteId } } } })).map((t) => ({ id: t.id, name: t.name, group: t.group, level: t.marks[0]?.level ?? 0 }));

export const getXpLog = (userId: string) => db.xpTransaction.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 12 });
export const getFacts = async (userId: string) => (await collectFacts(db, userId)).facts;

export async function getOwnedItems(userId: string): Promise<string[]> {
  return (await db.userAvatarItem.findMany({ where: { userId }, include: { item: { select: { code: true } } } })).map((i) => i.item.code).filter((c) => catalogItem(c));
}

/** Только внутри одного сбора: XP берём из начислений, привязанных к нему. */
export async function getLeaderboard(eventId: string) {
  const bookings = await db.booking.findMany({ where: { eventId, status: { in: ["CONFIRMED", "COMPLETED"] }, athlete: { deletedAt: null } }, include: { athlete: { select: { id: true, firstName: true, lastName: true, athleteProfile: { select: { level: true, ageGroup: true } } } } } });
  const sums = await db.xpTransaction.groupBy({ by: ["userId"], where: { eventId, userId: { in: bookings.map((b) => b.athleteId) } }, _sum: { amount: true } });
  const xp = new Map(sums.map((s) => [s.userId, s._sum.amount ?? 0]));
  const rows = bookings.map((b) => ({ userId: b.athleteId, name: shortName(b.athlete), level: b.athlete.athleteProfile?.level ?? 1, group: b.athlete.athleteProfile?.ageGroup ?? null, xp: xp.get(b.athleteId) ?? 0 })).sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name, "ru"));
  // Одинаковый XP даёт одинаковое место
  return rows.map((r) => ({ ...r, place: rows.findIndex((x) => x.xp === r.xp) + 1 }));
}
export type LeaderRow = Awaited<ReturnType<typeof getLeaderboard>>[number];
export const leaderboardEvents = (athleteId: string) =>
  db.event.findMany({ where: { bookings: { some: { athleteId, status: { in: ["CONFIRMED", "COMPLETED"] } } }, startDate: { lte: today() }, deletedAt: null }, orderBy: { startDate: "desc" }, select: { id: true, title: true, startDate: true, endDate: true } });

export const getChildren = (parentId: string) =>
  db.parentLink.findMany({ where: { parentId, status: "ACTIVE" }, include: { athlete: { select: { id: true, firstName: true, lastName: true } } }, orderBy: { createdAt: "asc" } });
