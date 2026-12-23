import "server-only";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { audit, diffOf } from "@/lib/audit";
import type { Actor } from "@/lib/auth/guards";
import { issueToken } from "@/lib/auth/tokens";
import { db } from "@/lib/db";
import { saveLoadout } from "@/lib/gamification/progress";
import { coachVerifiedMail, inviteMail, inviteUrl } from "@/lib/mail/templates";
import { sendMail } from "@/lib/mail/send";
import { pageField, pagesOf, searchField, skipTake } from "@/lib/paging";
import { fail, ok, type Result } from "@/lib/result";

export const ROLE_LABELS = { ATHLETE: "Спортсмен", PARENT: "Родитель", COACH: "Тренер", ADMIN: "Администратор", AGENT: "Агент" } as const;
export const userListSchema = z.object({ q: searchField, role: z.enum(["ATHLETE", "PARENT", "COACH", "ADMIN"]).optional().catch(undefined), status: z.enum(["ACTIVE", "PENDING", "BLOCKED"]).optional().catch(undefined), sort: z.enum(["name", "new"]).catch("name"), page: pageField });

export async function listUsers(f: z.output<typeof userListSchema>) {
  const where: Prisma.UserWhereInput = {
    deletedAt: null, ...(f.role ? { role: f.role } : {}), ...(f.status ? { status: f.status } : {}),
    ...(f.q ? { OR: [{ lastName: { contains: f.q, mode: "insensitive" } }, { firstName: { contains: f.q, mode: "insensitive" } }, { email: { contains: f.q, mode: "insensitive" } }] } : {}),
  };
  const [items, total] = await Promise.all([db.user.findMany({ where, orderBy: f.sort === "new" ? { createdAt: "desc" } : [{ lastName: "asc" }, { firstName: "asc" }], ...skipTake(f.page), select: { id: true, firstName: true, lastName: true, email: true, role: true, status: true } }), db.user.count({ where })]);
  return { items, total, pages: pagesOf(total) };
}
export async function getUser(id: string) {
  const user = await db.user.findFirst({ where: { id, deletedAt: null }, include: { athleteProfile: true, coachProfile: true, childLinks: { include: { parent: { select: { firstName: true, lastName: true } } } }, parentLinks: { include: { athlete: { select: { id: true, firstName: true, lastName: true } } } } } });
  if (!user) return null;
  const { passwordHash, ...rest } = user;
  return { ...rest, activated: passwordHash !== null };
}

export const userBulkSchema = z.object({ op: z.enum(["block", "unblock"], { error: "Выберите действие" }), ids: z.union([z.string(), z.array(z.string())], { error: "Отметьте людей" }).transform((v) => [v].flat()).pipe(z.array(z.string()).min(1).max(100)) });
export const USER_OPS = { block: "Заблокировать", unblock: "Разблокировать" } as const;
export const USER_DONE = { block: "Доступ закрыт", unblock: "Доступ открыт" } as const;
export const previewUsers = (ids: string[]) => db.user.findMany({ where: { id: { in: ids }, deletedAt: null }, select: { id: true, firstName: true, lastName: true, role: true, status: true }, orderBy: { lastName: "asc" } });

export async function applyToUsers(actor: Actor, { op, ids }: z.output<typeof userBulkSchema>): Promise<Result<{ count: number }>> {
  if (op === "block" && ids.includes(actor.id)) return fail("CONFLICT", "Себя заблокировать нельзя");
  return db.$transaction(async (tx) => {
    const users = await tx.user.findMany({ where: { id: { in: ids }, deletedAt: null, status: op === "block" ? { not: "BLOCKED" } : "BLOCKED" }, include: { coachProfile: true } });
    for (const u of users) {
      const status = op === "block" ? ("BLOCKED" as const) : !u.passwordHash || (u.role === "COACH" && !u.coachProfile?.verified) ? ("PENDING" as const) : ("ACTIVE" as const);
      // Блокировка сразу выкидывает из всех сессий
      await tx.user.update({ where: { id: u.id }, data: { status, sessionVersion: { increment: 1 } } });
      await audit(tx, { actorId: actor.id, actorRole: actor.role, action: `user.${op}`, entity: "User", entityId: u.id, diff: { status: [u.status, status] } });
    }
    return ok({ count: users.length });
  });
}

export async function verifyCoach(actor: Actor, id: string): Promise<Result<null>> {
  const coach = await db.user.findFirst({ where: { id, role: "COACH", deletedAt: null }, include: { coachProfile: true } });
  if (!coach?.coachProfile) return fail("CONFLICT", "Тренер ещё не заполнил анкету");
  if (coach.status === "BLOCKED") return fail("CONFLICT", "Сначала разблокируйте тренера");
  if (coach.coachProfile.verified && coach.status === "ACTIVE") return ok(null);
  await db.$transaction(async (tx) => {
    await tx.coachProfile.update({ where: { userId: id }, data: { verified: true, verifiedById: actor.id } });
    // Прав стало больше: прежние сессии закрываем, вход с новыми правами будет заново
    await tx.user.update({ where: { id }, data: { status: "ACTIVE", sessionVersion: { increment: 1 } } });
    await audit(tx, { actorId: actor.id, actorRole: actor.role, action: "coach.verified", entity: "User", entityId: id, diff: { status: [coach.status, "ACTIVE"] } });
  });
  await sendMail(coachVerifiedMail(coach.email, coach.firstName));
  return ok(null);
}

export async function resetAvatar(actor: Actor, id: string): Promise<Result<null>> {
  if (!(await db.athleteProfile.findUnique({ where: { userId: id } }))) return fail("NOT_FOUND", "Спортсмен не найден");
  await db.$transaction(async (tx) => { await saveLoadout(tx, id); await audit(tx, { actorId: actor.id, actorRole: actor.role, action: "avatar.reset", entity: "User", entityId: id, diff: {} }); });
  return ok(null);
}

export const assignSchema = z.object({ coachId: z.string().optional() });
export async function assignCoach(actor: Actor, athleteId: string, coachId: string | null): Promise<Result<null>> {
  const profile = await db.athleteProfile.findUnique({ where: { userId: athleteId } });
  if (!profile) return fail("NOT_FOUND", "Спортсмен не найден");
  if (coachId && !(await db.user.findFirst({ where: { id: coachId, role: "COACH", status: "ACTIVE", deletedAt: null } }))) return fail("VALIDATION", "Проверьте поля формы", { coachId: "Тренер недоступен" });
  await db.athleteProfile.update({ where: { userId: athleteId }, data: { coachId } });
  await audit(db, { actorId: actor.id, actorRole: actor.role, action: "athlete.coach", entity: "User", entityId: athleteId, diff: diffOf(profile, { coachId }) });
  return ok(null);
}

export const staffInviteSchema = z.object({ role: z.enum(["COACH", "ADMIN"], { error: "Выберите роль" }), firstName: z.string({ error: "Укажите имя" }).trim().min(1).max(60), lastName: z.string({ error: "Укажите фамилию" }).trim().min(1).max(60), email: z.string({ error: "Укажите email" }).trim().toLowerCase().pipe(z.email("Проверьте email")) });
type StaffInvite = z.output<typeof staffInviteSchema>;

async function createStaff(actorId: string | null, input: StaffInvite): Promise<Result<string>> {
  try {
    return ok(await db.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { ...input, status: "PENDING" } });
      await audit(tx, { actorId, actorRole: "ADMIN", action: "user.invited", entity: "User", entityId: user.id, diff: { role: [null, input.role] } });
      return issueToken(tx, user.id, "INVITE");
    }));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return fail("CONFLICT", "Проверьте поля формы", { email: "Этот email уже занят" });
    throw error;
  }
}
export async function inviteStaff(actor: Actor, input: StaffInvite): Promise<Result<null>> {
  const token = await createStaff(actor.id, input);
  if (!token.ok) return token;
  await sendMail(inviteMail(input.email, input.firstName, token.data));
  return ok(null);
}
/** Для команды на сервере: пригласить первого администратора изнутри ещё некому. Отдаёт ссылку, поэтому почта не нужна. */
export async function inviteFirstAdmin(input: StaffInvite): Promise<Result<string>> {
  const token = await createStaff(null, { ...input, role: "ADMIN" });
  return token.ok ? ok(inviteUrl(token.data)) : token;
}
export async function resendInvite(actor: Actor, id: string): Promise<Result<null>> {
  const user = await db.user.findFirst({ where: { id, deletedAt: null, passwordHash: null, status: { not: "BLOCKED" } } });
  if (!user) return fail("CONFLICT", "Пароль уже задан, приглашение не нужно");
  const sent = await sendMail(inviteMail(user.email, user.firstName, await issueToken(db, id, "INVITE")));
  await audit(db, { actorId: actor.id, actorRole: actor.role, action: "user.reinvited", entity: "User", entityId: id, diff: { sent } });
  return sent ? ok(null) : fail("INTERNAL", "Письмо не отправилось. Проверьте почтовые настройки.");
}

export async function softDeleteUser(actor: Actor, id: string): Promise<Result<null>> {
  if (id === actor.id) return fail("CONFLICT", "Себя удалить нельзя");
  const user = await db.user.findFirst({ where: { id, deletedAt: null } });
  if (!user) return fail("NOT_FOUND", "Пользователь не найден");
  const data = { deletedAt: new Date(), status: "BLOCKED" as const, email: `${id}@deleted.invalid` };
  await db.$transaction(async (tx) => {
    // Email освобождаем: человек сможет завести новый кабинет. Прежний адрес остаётся в журнале
    await tx.user.update({ where: { id }, data: { ...data, sessionVersion: { increment: 1 } } });
    await tx.booking.updateMany({ where: { athleteId: id, status: { in: ["CONFIRMED", "WAITLIST"] } }, data: { status: "CANCELLED" } });
    await tx.parentLink.updateMany({ where: { OR: [{ parentId: id }, { athleteId: id }] }, data: { status: "REVOKED" } });
    await tx.athleteProfile.updateMany({ where: { coachId: id }, data: { coachId: null } });
    await audit(tx, { actorId: actor.id, actorRole: actor.role, action: "user.deleted", entity: "User", entityId: id, diff: diffOf(user, data) });
  });
  return ok(null);
}
export const USER_STATUS = { ACTIVE: { label: "Активен", tone: "ok" }, PENDING: { label: "Ожидает", tone: "warn" }, BLOCKED: { label: "Заблокирован", tone: "error" } } as const;
