import "server-only";
import type { Prisma, Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { cache } from "react";
import { HOME, scopeOf, type Action, type Resource } from "@/lib/auth/permissions";
import { auth } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { fail, ok, type Result } from "@/lib/result";

export type Actor = { id: string; role: Exclude<Role, "AGENT">; firstName: string; lastName: string; status: "ACTIVE" | "PENDING"; onboarded: boolean };

const actorInclude = { athleteProfile: { select: { onboardedAt: true } }, coachProfile: { select: { userId: true } } } satisfies Prisma.UserInclude;
type ActorRow = Prisma.UserGetPayload<{ include: typeof actorInclude }>;

function toActor(user: ActorRow | null): Actor | null {
  if (!user || user.deletedAt || user.status === "BLOCKED" || user.role === "AGENT") return null;
  const onboarded = user.role === "ATHLETE" ? !!user.athleteProfile?.onboardedAt : user.role === "COACH" ? !!user.coachProfile : true;
  return { id: user.id, role: user.role, firstName: user.firstName, lastName: user.lastName, status: user.status, onboarded };
}

/** Роль и статус всегда из БД. Токен говорит только, кто это и не отозван ли он. */
export async function loadActor(userId: string, sessionVersion: number): Promise<Actor | null> {
  const user = await db.user.findUnique({ where: { id: userId }, include: actorInclude });
  return user?.sessionVersion === sessionVersion ? toActor(user) : null;
}
/** Только сразу после проверки пароля: права даёт сессия, а не email. */
export const actorByEmail = async (email: string) => toActor(await db.user.findUnique({ where: { email: email.trim().toLowerCase() }, include: actorInclude }));

/** Куда вести после входа. */
export const homeOf = (actor: Pick<Actor, "role" | "onboarded"> | null) => (!actor ? "/login" : actor.onboarded ? HOME[actor.role] : "/onboarding");

export const getActor = cache(async (): Promise<Actor | null> => {
  const session = await auth();
  return session?.user?.id ? loadActor(session.user.id, session.user.sessionVersion) : null;
});

/** Для действий и обработчиков: ошибка вместо редиректа. */
export async function authorize(...roles: Actor["role"][]): Promise<Result<Actor>> {
  const actor = await getActor();
  if (!actor) return fail("UNAUTHORIZED", "Войдите, чтобы продолжить");
  if (!roles.includes(actor.role)) return fail("FORBIDDEN", "Недостаточно прав");
  if (actor.role === "COACH" && actor.status !== "ACTIVE") return fail("FORBIDDEN", "Профиль тренера ещё не подтверждён");
  return ok(actor);
}

/** Для страниц: редирект на вход, онбординг или экран «нет доступа». */
export async function requirePage(path: string, ...roles: Actor["role"][]): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect(`/login?next=${encodeURIComponent(path)}`);
  if (!roles.includes(actor.role)) redirect("/no-access");
  if (!actor.onboarded || (actor.role === "COACH" && actor.status !== "ACTIVE")) redirect("/onboarding");
  return actor;
}

/** Закреплённые: личные спортсмены тренера и подтверждённые участники его сборов. */
export const assignedTo = (coachId: string): Prisma.UserWhereInput => ({
  role: "ATHLETE", deletedAt: null,
  OR: [{ athleteProfile: { coachId } }, { bookings: { some: { status: { in: ["CONFIRMED", "COMPLETED"] }, event: { coaches: { some: { coachId } } } } } }],
});

/** Связь с конкретным спортсменом: свой, ребёнок, закреплённый. */
export async function canAccessAthlete(actor: Pick<Actor, "id" | "role">, athleteId: string, resource: Resource, action: Action): Promise<boolean> {
  const scope = scopeOf(actor.role, resource, action);
  switch (scope) {
    case "all": return true;
    case "own": return actor.id === athleteId;
    case "child": return !!(await db.parentLink.findFirst({ where: { parentId: actor.id, athleteId, status: "ACTIVE" } }));
    case "assigned": return !!(await db.user.findFirst({ where: { id: athleteId, ...assignedTo(actor.id) } }));
    default: return false;
  }
}

export async function canSeeLeaderboard(actor: Pick<Actor, "id" | "role">, eventId: string): Promise<boolean> {
  const confirmed = { eventId, status: { in: ["CONFIRMED" as const, "COMPLETED" as const] } };
  switch (actor.role) {
    case "ADMIN": return true;
    case "COACH": return !!(await db.eventCoach.findUnique({ where: { eventId_coachId: { eventId, coachId: actor.id } } }));
    case "ATHLETE": return !!(await db.booking.findFirst({ where: { ...confirmed, athleteId: actor.id } }));
    case "PARENT": return !!(await db.booking.findFirst({ where: { ...confirmed, athlete: { childLinks: { some: { parentId: actor.id, status: "ACTIVE" } } } } }));
  }
}

/** Чужой аватар виден там же, где лидерборд: участникам общего сбора, их родителям и тренерам. */
export async function canSeeAvatar(actor: Pick<Actor, "id" | "role">, athleteId: string): Promise<boolean> {
  if (actor.id === athleteId || (await canAccessAthlete(actor, athleteId, "athlete", "read"))) return true;
  if (actor.role === "COACH") return false;
  const confirmed = { status: { in: ["CONFIRMED" as const, "COMPLETED" as const] } };
  const viewer: Prisma.UserWhereInput = actor.role === "PARENT" ? { childLinks: { some: { parentId: actor.id, status: "ACTIVE" } } } : { id: actor.id };
  return !!(await db.booking.findFirst({ where: { athleteId, ...confirmed, event: { bookings: { some: { ...confirmed, athlete: viewer } } } } }));
}
