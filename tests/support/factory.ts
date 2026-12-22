import type { AgeGroupCode, EventGender, EventType, Gender, Prisma, Role, User } from "@prisma/client";
import type { Actor } from "@/lib/auth/guards";
import { addDays, isoDay, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { saveLoadout, syncProgress } from "@/lib/gamification/progress";
import { generateProgram } from "@/lib/judo/program";
import { birthFor } from "@/tests/support/birth";
import { unique, uniquePhone } from "@/tests/support/unique";

export const makeUser = (role: Role, data: Partial<Prisma.UserUncheckedCreateInput> = {}) =>
  db.user.create({ data: { email: `${role.toLowerCase()}-${unique()}@example.test`, role, firstName: "Тест", lastName: "Тестов", status: "ACTIVE", ...data } });

export async function makeCoach(data: Partial<Prisma.UserUncheckedCreateInput> = {}) {
  const user = await makeUser("COACH", { firstName: "Тимур", lastName: "Тренеров", ...data });
  await db.coachProfile.create({ data: { userId: user.id, bio: "Тренер по дзюдо", disciplines: ["Дзюдо"], cities: ["Сочи"], verified: user.status === "ACTIVE" } });
  return user;
}

export async function makeAthlete({ age = 16, gender = "MALE" as Gender, coachId, weight = 64, ...data }: { age?: number; gender?: Gender; coachId?: string; weight?: number } & Partial<Prisma.UserUncheckedCreateInput> = {}) {
  const user = await makeUser("ATHLETE", { firstName: "Артём", lastName: "Борцов", birthDate: birthFor(age), city: "Сочи", ...data });
  const ageGroup: AgeGroupCode = age < 15 ? "U15" : age < 18 ? "U18" : "U21";
  await db.athleteProfile.create({ data: { userId: user.id, gender, ageGroup, weightKg: weight, rank: "II", experienceYears: 5, club: "Arena One", coachId, onboardedAt: new Date(), emergencyContactName: "Борцова Анна", emergencyContactPhone: uniquePhone() } });
  await db.$transaction(async (tx) => { await syncProgress(tx, user.id); await saveLoadout(tx, user.id); });
  return user;
}

export async function makeParent(athleteId: string, status: "ACTIVE" | "PENDING" | "REVOKED" = "ACTIVE") {
  const user = await makeUser("PARENT", { firstName: "Анна", lastName: "Борцова" });
  await db.parentLink.create({ data: { parentId: user.id, athleteId, status } });
  return user;
}

type EventInput = { type?: EventType; inDays?: number; days?: number; capacity?: number; price?: number; ageGroup?: AgeGroupCode; gender?: EventGender; published?: boolean; coachIds?: string[]; title?: string; city?: string };
export async function makeEvent({ type = "CAMP", inDays = 60, days = 10, capacity = 20, price = 30_000, ageGroup, gender = "ANY", published = true, coachIds = [], title, city = "Сочи" }: EventInput = {}) {
  const key = unique();
  const startDate = addDays(today(), inDays);
  return db.event.create({
    data: {
      slug: `event-${key}`, type, title: title ?? `Сбор ${key}`, city, address: "ул. Спортивная, 1", startDate, endDate: addDays(startDate, days - 1), price, capacity, level: "Любой", gender, description: "Тестовый сбор", included: ["Тренировки"],
      coverImage: "/covers/arena.webp", published, ageGroupId: ageGroup ? (await db.ageGroup.findUniqueOrThrow({ where: { code: ageGroup } })).id : null,
      program: { create: generateProgram(type, days) }, coaches: { create: coachIds.map((coachId) => ({ coachId, role: "Тренер" })) },
    },
  });
}

export const book = (eventId: string, athleteId: string, status: "CONFIRMED" | "WAITLIST" | "CANCELLED" | "COMPLETED" = "CONFIRMED") => db.booking.create({ data: { eventId, athleteId, status } });

/** Заполненная форма, которую агент подтверждает сам. */
export function form(over: Record<string, unknown> = {}) {
  const key = unique();
  return {
    submitterRole: "PARENT", submitterName: "Анна Борцова", submitterPhone: uniquePhone(), submitterEmail: `parent-${key}@example.test`,
    lastName: "Борцов", firstName: "Артём", birthDate: isoDay(birthFor(15)), gender: "MALE", city: "Сочи", athleteEmail: `athlete-${key}@example.test`, weightKg: 64, weightCategory: "-66", rank: "II", experienceYears: 5, club: "СШОР по дзюдо",
    emergencyContactName: "Борцов Сергей", emergencyContactPhone: uniquePhone(), consentParent: true, consentData: true, ...over,
  };
}
export const makeApplication = (eventId: string, over: Record<string, unknown> = {}, submittedById: string | null = null) =>
  db.application.create({ data: { eventId, formPayload: form(over) as Prisma.InputJsonObject, normalizedHash: unique(), submittedById } });

export const actorOf = (user: User): Actor => ({ id: user.id, role: user.role as Actor["role"], firstName: user.firstName, lastName: user.lastName, status: user.status === "PENDING" ? "PENDING" : "ACTIVE", onboarded: true });

export function formData(values: Record<string, unknown>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) for (const v of [value].flat()) if (v !== undefined && v !== null) data.append(key, v === true ? "on" : String(v));
  return data;
}
