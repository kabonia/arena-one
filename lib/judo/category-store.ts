import "server-only";
import type { AgeGroupCode, Gender } from "@prisma/client";
import type { Db } from "@/lib/db";
import { suggestCategory } from "@/lib/judo/weight";

export async function loadCategories(client: Db, group: AgeGroupCode, gender: Gender) {
  const rows = await client.weightCategory.findMany({ where: { gender, ageGroup: { code: group } } });
  return rows.map((c) => ({ id: c.id, label: c.label, minKg: Number(c.minKg), maxKg: c.maxKg === null ? null : Number(c.maxKg) })).sort((a, b) => (a.maxKg ?? Infinity) - (b.maxKg ?? Infinity));
}

/** Справочник в базе правит админ, поэтому категорию берём оттуда, а не из констант. */
export async function resolveCategoryId(client: Db, group: AgeGroupCode, gender: Gender, weight: number): Promise<string | null> {
  return suggestCategory(weight, await loadCategories(client, group, gender))?.id ?? null;
}
