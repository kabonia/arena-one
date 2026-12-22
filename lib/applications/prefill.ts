import "server-only";
import type { Prisma } from "@prisma/client";
import type { Actor } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import type { ApplicationInput } from "@/lib/applications/schema";

export type Prefill = { id: string; label: string; values: Partial<ApplicationInput> };

/** Своя заявка, за ребёнка или за закреплённого спортсмена: данные уже есть в профиле. */
export async function getPrefills(actor: Actor | null): Promise<Prefill[]> {
  if (!actor || actor.role === "ADMIN") return [];
  const where: Prisma.UserWhereInput = actor.role === "ATHLETE" ? { id: actor.id } : actor.role === "PARENT" ? { childLinks: { some: { parentId: actor.id, status: "ACTIVE" } } } : { athleteProfile: { coachId: actor.id } };
  const [me, athletes] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: actor.id } }),
    // Через AND: у тренера условие тоже по анкете, и одно не должно затереть другое
    db.user.findMany({ where: { AND: [where, { deletedAt: null, athleteProfile: { isNot: null } }] }, include: { athleteProfile: { include: { weightCategory: true } } }, orderBy: { lastName: "asc" }, take: 100 }),
  ]);
  return athletes.map((a) => {
    const p = a.athleteProfile!;
    return {
      id: a.id, label: `${a.lastName} ${a.firstName}`,
      values: {
        submitterRole: actor.role === "ATHLETE" ? "SELF" : actor.role === "PARENT" ? "PARENT" : "COACH",
        submitterName: `${me.firstName} ${me.lastName}`, submitterPhone: me.phone ?? "", submitterEmail: me.email,
        lastName: a.lastName, firstName: a.firstName, middleName: a.middleName ?? undefined, birthDate: a.birthDate?.toISOString().slice(0, 10), gender: p.gender, city: a.city ?? "", athleteEmail: a.email,
        weightKg: p.weightKg ? Number(p.weightKg) : undefined, weightCategory: p.weightCategory?.label, rank: p.rank, experienceYears: p.experienceYears, club: p.club ?? "",
        emergencyContactName: p.emergencyContactName?.replace(/[^\p{L}' -]/gu, "").trim() ?? "", emergencyContactPhone: p.emergencyContactPhone ?? "",
      },
    };
  });
}
