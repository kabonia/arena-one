import "server-only";
import { type ApplicationStatus, type BookingStatus, Prisma } from "@prisma/client";
import type { Normalized } from "@/lib/agent/types";
import { audit } from "@/lib/audit";
import { issueToken } from "@/lib/auth/tokens";
import { dateOnly } from "@/lib/dates";
import { db, type Tx } from "@/lib/db";
import { TAKEN } from "@/lib/events/queries";
import { formatDateRange, fullName } from "@/lib/format";
import { saveLoadout, syncProgress } from "@/lib/gamification/progress";
import { resolveCategoryId } from "@/lib/judo/category-store";
import { log } from "@/lib/log";
import { coachMail, decisionMail, inviteMail } from "@/lib/mail/templates";
import { sendMail, type Mail } from "@/lib/mail/send";

export type Outcome = "CONFIRM" | "WAITLIST" | "REJECT";
type By = { actorId: string | null; role: "AGENT" | "ADMIN" };
type Input = { applicationId: string; outcome: Outcome; normalized: Normalized; reasons: string[]; by: By };
export type ActResult = { applied: boolean; status: ApplicationStatus };

const STATUS: Record<By["role"], Record<Outcome, ApplicationStatus>> = {
  AGENT: { CONFIRM: "AUTO_CONFIRMED", WAITLIST: "AUTO_WAITLIST", REJECT: "REJECTED" },
  ADMIN: { CONFIRM: "CONFIRMED", WAITLIST: "WAITLIST", REJECT: "REJECTED" },
};
const BOOKING: Record<Outcome, BookingStatus> = { CONFIRM: "CONFIRMED", WAITLIST: "WAITLIST", REJECT: "CANCELLED" };
export class CapacityError extends Error {}

/** Находит кабинет по email или создаёт новый: уже с анкетой и стартовым аватаром. */
async function ensureAthlete(tx: Tx, n: Normalized, coachId: string | null) {
  const existing = await tx.user.findUnique({ where: { email: n.athleteEmail! }, include: { athleteProfile: true } });
  if (existing && existing.role !== "ATHLETE") throw new Error("Email спортсмена занят другой ролью");
  const user = existing ?? (await tx.user.create({
    data: { email: n.athleteEmail!, role: "ATHLETE", status: "PENDING", firstName: n.firstName, lastName: n.lastName, middleName: n.middleName, birthDate: dateOnly(n.birthDate!), city: n.city, phone: n.submitterRole === "SELF" ? n.submitter.phone : null },
  }));
  if (!existing?.athleteProfile) {
    await tx.user.update({ where: { id: user.id }, data: { birthDate: dateOnly(n.birthDate!), city: user.city ?? n.city } });
    await tx.athleteProfile.create({
      data: {
        userId: user.id, gender: n.gender!, ageGroup: n.ageGroup, weightKg: n.weightKg, rank: n.rank ?? "NONE", experienceYears: n.experienceYears ?? 0, club: n.club, coachId,
        weightCategoryId: n.ageGroup && n.weightKg ? await resolveCategoryId(tx, n.ageGroup, n.gender!, n.weightKg) : null,
        emergencyContactName: n.emergencyContactName, emergencyContactPhone: n.emergencyContactPhone,
        parentConsentAt: n.consentParent ? new Date() : null, parentConsentName: `${n.submitter.lastName} ${n.submitter.firstName}`.trim(), onboardedAt: new Date(),
      },
    });
    await syncProgress(tx, user.id);
    await saveLoadout(tx, user.id);
  }
  return { user, created: !existing };
}

async function ensureParent(tx: Tx, n: Normalized, athleteId: string): Promise<Mail | null> {
  if (n.submitterRole !== "PARENT" || !n.submitter.email || n.submitter.email === n.athleteEmail) return null;
  const existing = await tx.user.findUnique({ where: { email: n.submitter.email } });
  if (existing && existing.role !== "PARENT") return null;
  const parent = existing ?? (await tx.user.create({ data: { email: n.submitter.email, role: "PARENT", status: "PENDING", firstName: n.submitter.firstName, lastName: n.submitter.lastName || n.lastName, phone: n.submitter.phone } }));
  await tx.parentLink.upsert({ where: { parentId_athleteId: { parentId: parent.id, athleteId } }, create: { parentId: parent.id, athleteId, status: "ACTIVE" }, update: {} });
  return existing ? null : inviteMail(parent.email, parent.firstName, await issueToken(tx, parent.id, "INVITE"));
}

/**
 * Единственное место, где решение превращается в профиль, бронь и письма.
 * Агент действует, только пока заявка в PROCESSING: решение админа он не перезапишет.
 */
export async function act({ applicationId, outcome: wanted, normalized: n, reasons, by }: Input): Promise<ActResult> {
  const mails: Mail[] = [];
  const result = await db.$transaction(async (tx) => {
    const app = await tx.application.findUniqueOrThrow({ where: { id: applicationId } });
    // Очередь за местами: последнее место достанется одному
    await tx.$queryRaw`SELECT 1 FROM "Event" WHERE id = ${app.eventId} FOR UPDATE`;
    const [locked] = await tx.$queryRaw<{ status: ApplicationStatus }[]>`SELECT status FROM "Application" WHERE id = ${applicationId} FOR UPDATE`;
    if (by.role === "AGENT" && locked!.status !== "PROCESSING") return { applied: false, status: locked!.status };

    const event = await tx.event.findUniqueOrThrow({ where: { id: app.eventId }, include: { coaches: { where: { coach: { status: "ACTIVE", deletedAt: null } }, include: { coach: true } } } });
    // Своё место второй раз не занимаем: ни в этой заявке, ни если спортсмен уже в списке
    const taken = await tx.booking.count({
      where: {
        eventId: event.id, status: { in: [...TAKEN] }, OR: [{ sourceApplicationId: null }, { sourceApplicationId: { not: applicationId } }],
        ...(n.athleteEmail ? { athlete: { email: { not: n.athleteEmail } } } : {}),
      },
    });
    let outcome = wanted;
    if (outcome === "CONFIRM" && taken >= event.capacity) {
      if (by.role === "ADMIN") throw new CapacityError("Свободных мест нет. Увеличьте вместимость или отправьте в лист ожидания.");
      outcome = "WAITLIST";
    }

    let athleteId = app.athleteId;
    if (outcome !== "REJECT") {
      const coachId = n.submitterRole === "COACH" && app.submittedById && (await tx.user.findUnique({ where: { id: app.submittedById } }))?.role === "COACH" ? app.submittedById : null;
      const { user, created } = await ensureAthlete(tx, n, coachId);
      athleteId = user.id;
      if (created) {
        mails.push(inviteMail(user.email, user.firstName, await issueToken(tx, user.id, "INVITE"), event.title));
        const parentMail = await ensureParent(tx, n, user.id);
        if (parentMail) mails.push(parentMail);
      }
      if (outcome === "CONFIRM") for (const { coach } of event.coaches) if (coach.notifyEmail) mails.push(coachMail(coach.email, event.title, fullName(user)));
    }
    if (athleteId) {
      if (outcome === "REJECT") await tx.booking.updateMany({ where: { sourceApplicationId: applicationId }, data: { status: "CANCELLED" } });
      else {
        // Email исправили после решения: прежний кабинет место больше не держит
        await tx.booking.updateMany({ where: { sourceApplicationId: applicationId, athleteId: { not: athleteId } }, data: { status: "CANCELLED", sourceApplicationId: null } });
        await tx.booking.upsert({
          where: { eventId_athleteId: { eventId: event.id, athleteId } },
          create: { eventId: event.id, athleteId, status: BOOKING[outcome], sourceApplicationId: applicationId }, update: { status: BOOKING[outcome], sourceApplicationId: applicationId },
        });
      }
    }

    const status = STATUS[by.role][outcome];
    const statusReasons = outcome === wanted ? reasons : [...reasons, "Пока шла проверка, места закончились"];
    await tx.application.update({ where: { id: applicationId }, data: { status, statusReasons, athleteId, decidedAt: new Date() } });
    await audit(tx, { actorId: by.actorId, actorRole: by.role, action: `application.${outcome.toLowerCase()}`, entity: "Application", entityId: applicationId, diff: { status: [locked!.status, status], reasons: statusReasons } });
    if (n.submitter.email) mails.push(decisionMail(n.submitter.email, event.title, formatDateRange(event.startDate, event.endDate), outcome === "CONFIRM" ? "CONFIRMED" : outcome === "WAITLIST" ? "WAITLIST" : "REJECTED", statusReasons));
    return { applied: true, status };
  }, { timeout: 30_000, isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

  // Письма только после фиксации: откат не должен оставить приглашение в никуда
  const sent = await Promise.all(mails.map(sendMail));
  log.info("application.acted", { applicationId, status: result.status, applied: result.applied, mails: sent.length, failedMails: sent.filter((s) => !s).length });
  return result;
}
