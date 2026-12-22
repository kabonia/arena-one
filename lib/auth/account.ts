import "server-only";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { audit } from "@/lib/audit";
import type { Actor } from "@/lib/auth/guards";
import { hashPassword, passwordSchema, verifyPassword } from "@/lib/auth/password";
import { hit } from "@/lib/auth/rate-limit";
import { consumeToken, issueToken } from "@/lib/auth/tokens";
import { today, dateOnly } from "@/lib/dates";
import { db } from "@/lib/db";
import { saveLoadout, syncProgress } from "@/lib/gamification/progress";
import { DEFAULT_LOADOUT, loadoutSchema } from "@/lib/avatar/catalog";
import { AGE_RANGE_TEXT, ageGroupOn } from "@/lib/judo/age-groups";
import { resolveCategoryId } from "@/lib/judo/category-store";
import { RANKS } from "@/lib/judo/ranks";
import { inviteMail, resetMail } from "@/lib/mail/templates";
import { sendMail } from "@/lib/mail/send";
import { fail, ok, type Result } from "@/lib/result";
import { STARTERS } from "@/lib/avatar/starters";

const email = z.string({ error: "Укажите email" }).trim().toLowerCase().max(120).pipe(z.email("Проверьте email"));
const name = (label: string) => z.string({ error: label }).trim().min(1, label).max(60).regex(/^[\p{L}][\p{L}' -]*$/u, "Только буквы, пробел и дефис");
const phone = z.string({ error: "Укажите телефон" }).trim().refine((v) => /^\d{10,15}$/.test(v.replace(/\D/g, "")), "Телефон: 10 цифр после +7");

export const registerSchema = z.object({ role: z.enum(["ATHLETE", "COACH"], { error: "Кто вы?" }), firstName: name("Укажите имя"), lastName: name("Укажите фамилию"), email, password: passwordSchema });

export async function registerUser(input: z.output<typeof registerSchema>): Promise<Result<{ id: string }>> {
  const { password, ...data } = input;
  const passwordHash = await hashPassword(password);
  try {
    const user = await db.user.create({ data: { ...data, passwordHash, status: data.role === "COACH" ? "PENDING" : "ACTIVE" } });
    return ok({ id: user.id });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return fail("CONFLICT", "Проверьте поля формы", { email: "Этот email уже занят. Войдите или восстановите пароль" });
    throw error;
  }
}

/** Ответ всегда один и тот же: существование email не раскрываем. */
export const forgotSchema = z.object({ email });
export async function requestReset(input: z.output<typeof forgotSchema>) {
  // Молча: иначе по ответу видно, какие адреса у нас есть, а чужую почту можно завалить письмами
  if (!(await hit("recoveryEmail", input.email))) return;
  const user = await db.user.findUnique({ where: { email: input.email } });
  if (!user || user.deletedAt || user.status === "BLOCKED") return;
  // Пароля ещё нет: шлём приглашение, а не сброс
  if (user.passwordHash) await sendMail(resetMail(user.email, await issueToken(db, user.id, "PASSWORD_RESET")));
  else await sendMail(inviteMail(user.email, user.firstName, await issueToken(db, user.id, "INVITE")));
}

export const setPasswordSchema = z.object({ token: z.string().min(20).max(200), password: passwordSchema, repeat: z.string({ error: "Повторите пароль" }) })
  .refine((v) => v.password === v.repeat, { path: ["repeat"], message: "Пароли не совпадают" });

/** Роль берётся из приглашённой записи, из формы её не принимаем. */
export async function setPasswordByToken(kind: "INVITE" | "PASSWORD_RESET", input: z.output<typeof setPasswordSchema>): Promise<Result<{ email: string }>> {
  const passwordHash = await hashPassword(input.password);
  return db.$transaction(async (tx) => {
    const userId = await consumeToken(tx, input.token, kind);
    if (!userId) return fail("NOT_FOUND", "Ссылка устарела или уже использована. Запросите новую.");
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
    const activate = kind === "INVITE" && user.role !== "COACH";
    await tx.user.update({ where: { id: userId }, data: { passwordHash, sessionVersion: { increment: 1 }, ...(activate ? { status: "ACTIVE" } : {}) } });
    if (kind === "INVITE") await tx.parentLink.updateMany({ where: { parentId: userId, status: "PENDING" }, data: { status: "ACTIVE" } });
    return ok({ email: user.email });
  });
}

export const changePasswordSchema = z.object({ current: z.string({ error: "Введите текущий пароль" }).min(1), password: passwordSchema });
export async function changePassword(actor: Actor, input: z.output<typeof changePasswordSchema>): Promise<Result<{ email: string }>> {
  const user = await db.user.findUniqueOrThrow({ where: { id: actor.id } });
  if (!(await verifyPassword(user.passwordHash, input.current))) return fail("VALIDATION", "Проверьте поля формы", { current: "Текущий пароль не подошёл" });
  await db.user.update({ where: { id: actor.id }, data: { passwordHash: await hashPassword(input.password), sessionVersion: { increment: 1 } } });
  return ok({ email: user.email });
}

export const revokeSessions = (userId: string) => db.user.update({ where: { id: userId }, data: { sessionVersion: { increment: 1 } } });

export const athleteOnboardingSchema = z.object({
  birthDate: z.iso.date("Укажи дату рождения"),
  gender: z.enum(["MALE", "FEMALE"], { error: "Выбери пол" }),
  weightKg: z.coerce.number({ error: "Укажи вес" }).min(20, "От 20 кг").max(200, "До 200 кг"),
  rank: z.enum(RANKS, { error: "Выбери разряд" }),
  experienceYears: z.coerce.number({ error: "Сколько лет в дзюдо?" }).int().min(0).max(15),
  club: z.string({ error: "Укажи клуб" }).trim().min(1, "Укажи клуб").max(100),
  city: z.string({ error: "Укажи город" }).trim().min(1, "Укажи город").max(60),
  emergencyContactName: name("Кому звонить?"),
  emergencyContactPhone: phone,
  parentConsentName: name("Имя и фамилия того, кто согласен"),
  consent: z.union([z.literal("on"), z.literal(true)], { error: "Без согласия кабинет не открыть" }),
  starter: z.enum(Object.keys(STARTERS) as [keyof typeof STARTERS], { error: "Выбери образ" }),
});

export async function onboardAthlete(actor: Actor, input: z.output<typeof athleteOnboardingSchema>): Promise<Result<null>> {
  const birthDate = dateOnly(input.birthDate);
  const group = ageGroupOn(birthDate, today());
  if (!group) return fail("VALIDATION", "Проверьте поля формы", { birthDate: `Кабинет открыт для спортсменов ${AGE_RANGE_TEXT}` });
  const { gender, weightKg, rank, experienceYears, club, city, emergencyContactName, emergencyContactPhone, parentConsentName, starter } = input;
  const profile = {
    gender, weightKg, rank, experienceYears, club, emergencyContactName, emergencyContactPhone, parentConsentName, parentConsentAt: new Date(), onboardedAt: new Date(), ageGroup: group,
    weightCategoryId: await resolveCategoryId(db, group, gender, weightKg),
  };
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: actor.id }, data: { birthDate, city } });
    await tx.athleteProfile.upsert({ where: { userId: actor.id }, create: { userId: actor.id, ...profile }, update: profile });
    await syncProgress(tx, actor.id);
    await saveLoadout(tx, actor.id, loadoutSchema.parse({ ...DEFAULT_LOADOUT, ...STARTERS[starter].items }));
  });
  return ok(null);
}

const csv = (message: string) => z.string({ error: message }).transform((v) => v.split(",").map((s) => s.trim()).filter(Boolean)).pipe(z.array(z.string().max(60)).min(1, message).max(10));
export const coachOnboardingSchema = z.object({ bio: z.string({ error: "Расскажите о себе" }).trim().min(20, "Хотя бы пара предложений").max(1000), disciplines: csv("Укажите дисциплины"), cities: csv("Укажите города") });

export async function onboardCoach(actor: Actor, input: z.output<typeof coachOnboardingSchema>): Promise<Result<null>> {
  await db.$transaction(async (tx) => {
    await tx.coachProfile.upsert({ where: { userId: actor.id }, create: { userId: actor.id, ...input }, update: input });
    await audit(tx, { actorId: actor.id, actorRole: actor.role, action: "coach.onboarded", entity: "User", entityId: actor.id, diff: { disciplines: input.disciplines } });
  });
  return ok(null);
}

export const inviteParentSchema = z.object({ firstName: name("Имя родителя"), lastName: name("Фамилия родителя"), email });
export async function inviteParent(actor: Actor, input: z.output<typeof inviteParentSchema>): Promise<Result<null>> {
  const existing = await db.user.findUnique({ where: { email: input.email } });
  if (existing && existing.role !== "PARENT") return fail("CONFLICT", "Проверьте поля формы", { email: "Этот email занят другой ролью" });
  if (existing?.status === "BLOCKED") return fail("CONFLICT", "Проверьте поля формы", { email: "Кабинет с этим email закрыт. Напиши организатору" });
  const token = await db.$transaction(async (tx) => {
    const parent = existing ?? (await tx.user.create({ data: { ...input, role: "PARENT", status: "PENDING" } }));
    const active = existing?.status === "ACTIVE";
    // Спортсмен сам открывает родителю свой кабинет, поэтому отдельного подтверждения не нужно
    await tx.parentLink.upsert({ where: { parentId_athleteId: { parentId: parent.id, athleteId: actor.id } }, create: { parentId: parent.id, athleteId: actor.id, status: active ? "ACTIVE" : "PENDING" }, update: { status: active ? "ACTIVE" : "PENDING" } });
    await audit(tx, { actorId: actor.id, actorRole: actor.role, action: "parent.invited", entity: "User", entityId: parent.id, diff: {} });
    return active ? null : issueToken(tx, parent.id, "INVITE");
  });
  if (token) await sendMail(inviteMail(input.email, input.firstName, token));
  return ok(null);
}

export const profileSchema = z.object({ firstName: name("Укажите имя"), lastName: name("Укажите фамилию"), phone: phone.optional(), city: z.string().trim().max(60).optional(), notifyEmail: z.literal("on").optional().transform((v) => v === "on") });
export async function updateProfile(actor: Actor, input: z.output<typeof profileSchema>): Promise<Result<null>> {
  await db.user.update({ where: { id: actor.id }, data: { ...input, phone: input.phone ?? null, city: input.city ?? null } });
  return ok(null);
}

export async function getAccount(userId: string) {
  return db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true, firstName: true, lastName: true, phone: true, city: true, notifyEmail: true, role: true, birthDate: true, athleteProfile: { include: { weightCategory: true } }, childLinks: { where: { status: { not: "REVOKED" } }, include: { parent: { select: { firstName: true, lastName: true, email: true } } } } },
  });
}
