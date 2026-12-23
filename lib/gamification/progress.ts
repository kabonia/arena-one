import "server-only";
import { Prisma, type AvatarSlot, type XpReason } from "@prisma/client";
import { CATALOG, DEFAULT_LOADOUT, SLOTS, type Loadout, type Slot } from "@/lib/avatar/catalog";
import { isoDay, today } from "@/lib/dates";
import type { Db, Tx } from "@/lib/db";
import { XP } from "@/lib/gamification/config";
import { levelFor } from "@/lib/gamification/levels";
import { isUnlocked, unlockRuleSchema, type Facts } from "@/lib/gamification/rules";
import { computeStreak } from "@/lib/gamification/streak";

type FactInput = { userId: string; reason: Exclude<XpReason, "ACHIEVEMENT" | "REVERSAL">; refType: string; refId: string; eventId?: string | null };

/** Одна блокировка на спортсмена: два тренера не начислят один факт дважды. */
export const lockAthlete = (tx: Tx, userId: string) =>
  tx.$queryRaw`SELECT 1 FROM "AthleteProfile" WHERE "userId" = ${userId} FOR UPDATE`;

/**
 * Начисление за факт. Идемпотентно по (userId, reason, refId).
 * Если факт отменяли и подтвердили снова, добавляется запись с суффиксом: история не переписывается.
 */
export async function awardFact(tx: Tx, f: FactInput): Promise<boolean> {
  const { active, total } = await factState(tx, f.userId, f.reason, f.refId);
  if (active) return false;
  const refId = total ? `${f.refId}#${total + 1}` : f.refId;
  const { count } = await tx.xpTransaction.createMany({
    data: [{ userId: f.userId, amount: XP[f.reason], reason: f.reason, refType: f.refType, refId, eventId: f.eventId ?? null }],
    skipDuplicates: true,
  });
  return count > 0;
}

/** Факт оказался ошибкой: компенсирующая запись вместо правки. */
export async function reverseFact(tx: Tx, userId: string, reason: XpReason, refId: string): Promise<boolean> {
  const { active } = await factState(tx, userId, reason, refId);
  if (!active) return false;
  await tx.xpTransaction.create({
    data: { userId, amount: -active.amount, reason: "REVERSAL", refType: "XpTransaction", refId: active.id, eventId: active.eventId },
  });
  return true;
}

async function factState(tx: Tx, userId: string, reason: XpReason, refId: string) {
  const rows = await tx.xpTransaction.findMany({ where: { userId, reason, OR: [{ refId }, { refId: { startsWith: `${refId}#` } }] } });
  const reversed = new Set((await tx.xpTransaction.findMany({ where: { userId, reason: "REVERSAL", refId: { in: rows.map((r) => r.id) } } })).map((r) => r.refId));
  return { active: rows.find((r) => !reversed.has(r.id)), total: rows.length };
}

const activeMetrics = { correctedBy: null } satisfies Prisma.MetricWhereInput;

export async function collectFacts(db: Db, userId: string): Promise<{ facts: Facts; xp: number; streak: { current: number; best: number }; lastDay: string | null }> {
  const [txs, sums, achievements, attended, metricDays] = await Promise.all([
    db.xpTransaction.findMany({ where: { userId }, select: { id: true, amount: true, reason: true, refId: true } }),
    db.metric.groupBy({ by: ["type"], where: { athleteId: userId, type: { in: ["RANDORI_ROUNDS", "IPPON"] }, ...activeMetrics }, _sum: { value: true } }),
    db.userAchievement.count({ where: { userId } }),
    db.attendance.findMany({ where: { present: true, booking: { athleteId: userId } }, select: { date: true } }),
    db.metric.findMany({ where: { athleteId: userId, ...activeMetrics }, select: { recordedAt: true } }),
  ]);
  const reversed = new Set(txs.filter((t) => t.reason === "REVERSAL").map((t) => t.refId));
  const of = (reason: XpReason) => txs.filter((t) => t.reason === reason && !reversed.has(t.id)).length;
  const sum = (type: "RANDORI_ROUNDS" | "IPPON") => Number(sums.find((s) => s.type === type)?._sum.value ?? 0);
  const xp = Math.max(0, txs.reduce((acc, t) => acc + t.amount, 0));
  const days = [...attended.map((a) => a.date.toISOString().slice(0, 10)), ...metricDays.map((m) => isoDay(m.recordedAt))].sort();
  const streak = computeStreak(days, today());
  return {
    xp, streak, lastDay: days.at(-1) ?? null,
    facts: {
      LEVEL: levelFor(xp), STREAK: streak.best, CAMPS: of("CAMP_COMPLETED"), RECORDS: of("PERSONAL_RECORD"), ACHIEVEMENTS: achievements,
      METRICS: of("METRICS_FILLED"), RANDORI: sum("RANDORI_ROUNDS"), WEIGHINS: of("WEIGH_IN"), IPPON: sum("IPPON"), TOURNAMENT_WIN: of("TOURNAMENT_WIN"),
    },
  };
}

export async function grantAchievement(tx: Tx, userId: string, achievement: { id: string; code: string; xpReward: number }, awardedById?: string, eventId?: string | null) {
  const { count } = await tx.userAchievement.createMany({ data: [{ userId, achievementId: achievement.id, awardedById }], skipDuplicates: true });
  if (!count) return false;
  await tx.xpTransaction.createMany({
    data: [{ userId, amount: achievement.xpReward, reason: "ACHIEVEMENT", refType: "Achievement", refId: achievement.code, eventId: eventId ?? null }],
    skipDuplicates: true,
  });
  return true;
}

/** Пересчёт уровня, серии, ачивок и предметов из фактов. Открытое обратно не забирается. */
export async function syncProgress(tx: Tx, userId: string) {
  const catalog = await tx.achievement.findMany();
  const auto = catalog.map((a) => ({ ...a, rule: unlockRuleSchema.parse(a.unlockRule) })).filter((a) => a.rule.length);
  const owned = new Set((await tx.userAchievement.findMany({ where: { userId } })).map((a) => a.achievementId));
  const unlocked: string[] = [];
  let state = await collectFacts(tx, userId);
  // Ачивка даёт XP, XP даёт уровень, уровень открывает следующую ачивку
  for (;;) {
    const fresh = auto.filter((a) => !owned.has(a.id) && isUnlocked(a.rule, state.facts));
    if (!fresh.length) break;
    for (const a of fresh) {
      owned.add(a.id);
      if (await grantAchievement(tx, userId, a)) unlocked.push(a.title);
    }
    state = await collectFacts(tx, userId);
  }
  const codes = CATALOG.filter((i) => isUnlocked(i.unlockRule, state.facts)).map((i) => i.code);
  const items = await tx.avatarItem.findMany({ where: { code: { in: codes } }, select: { id: true } });
  await tx.userAvatarItem.createMany({ data: items.map((i) => ({ userId, itemId: i.id })), skipDuplicates: true });
  await tx.athleteProfile.update({
    where: { userId },
    data: {
      xp: state.xp, level: state.facts.LEVEL, streakDays: state.streak.current, bestStreakDays: state.streak.best,
      lastActivityAt: state.lastDay ? new Date(`${state.lastDay}T09:00:00Z`) : null,
    },
  });
  return { ...state, unlocked };
}

const slotKey = (slot: string) => `${slot.toLowerCase()}Id`;

/** Сборка из предметов. Готовый образ при этом снимается: показываем то, что сохранили последним. */
export async function saveLoadout(tx: Tx, userId: string, loadout: Loadout = DEFAULT_LOADOUT) {
  const items = await tx.avatarItem.findMany({ where: { code: { in: Object.values(loadout) } } });
  const ids = Object.fromEntries(
    SLOTS.map((slot) => {
      const item = items.find((i) => i.code === loadout[slot] && i.slot === (slot.toUpperCase() as AvatarSlot));
      if (!item) throw new Error(`Предмет ${loadout[slot]} не загружен в базу`);
      return [slotKey(slot), item.id];
    }),
  ) as Record<`${Slot}Id`, string>;
  const config = await tx.avatarConfig.upsert({ where: { userId }, create: { userId, ...ids }, update: { ...ids, look: null } });
  await tx.athleteProfile.update({ where: { userId }, data: { avatarConfigId: config.id } });
  return config;
}
