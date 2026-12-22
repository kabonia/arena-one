import "server-only";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { audit, diffOf } from "@/lib/audit";
import type { Actor } from "@/lib/auth/guards";
import { blocksSchema, PAGE_SLUGS, type Block, type PageSlug } from "@/lib/content/schema";
import { db } from "@/lib/db";
import { fail, ok, type Result } from "@/lib/result";

const lines = (v: unknown) => String(v ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
/** Поля b0.title, b0.body… обратно в блоки. Тип и порядок задаёт сохранённая страница, не форма. */
export function blocksFromForm(existing: Block[], form: Record<string, unknown>): unknown[] {
  return existing.map((block, i) => {
    const get = (key: string) => (form[`b${i}.${key}`] === undefined ? undefined : String(form[`b${i}.${key}`]));
    if (block.type === "text") return { type: "text", title: get("title"), body: get("body") };
    if (block.type === "list") return { type: "list", title: get("title"), items: lines(get("items")) };
    return { type: "figures", title: get("title"), body: get("body"), sample: get("sample") === "on", items: lines(get("items")).map((l) => { const [value = "", ...label] = l.split("|").map((s) => s.trim()); return { value, label: label.join("|") }; }) };
  });
}

export async function savePage(actor: Actor, slug: PageSlug, form: Record<string, unknown>): Promise<Result<null>> {
  const page = await db.staticPage.findUnique({ where: { slug } });
  if (!page) return fail("NOT_FOUND", "Страница не найдена");
  const before = blocksSchema.parse(page.blocks);
  const parsed = blocksSchema.safeParse(blocksFromForm(before, form));
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) fields[`b${String(issue.path[0])}.${String(issue.path[1] ?? "title")}`] ??= issue.path[1] === "items" && before[Number(issue.path[0])]?.type === "figures" ? "Каждая строка: число | подпись" : "Заполните поле";
    return fail("VALIDATION", "Проверьте поля формы", fields);
  }
  await db.$transaction(async (tx) => {
    await tx.staticPage.update({ where: { slug }, data: { blocks: parsed.data as Prisma.InputJsonValue } });
    await audit(tx, { actorId: actor.id, actorRole: actor.role, action: "content.updated", entity: "StaticPage", entityId: slug, diff: diffOf({ blocks: before }, { blocks: parsed.data }) });
  });
  return ok(null);
}

export const categorySchema = z.object({ label: z.string().trim().regex(/^[+-]\d{2,3}$/, "Вид -60 или +90"), minKg: z.coerce.number({ error: "Укажите нижнюю границу" }).min(0).max(300), maxKg: z.coerce.number().min(1).max(300).optional() }).refine((v) => v.maxKg === undefined || v.maxKg > v.minKg, { path: ["maxKg"], message: "Больше нижней границы" });
export const listCategories = () => db.weightCategory.findMany({ include: { ageGroup: true }, orderBy: [{ ageGroup: { code: "asc" } }, { gender: "desc" }, { minKg: "asc" }] });
export async function saveCategory(actor: Actor, id: string, input: z.output<typeof categorySchema>): Promise<Result<null>> {
  const before = await db.weightCategory.findUnique({ where: { id } });
  if (!before) return fail("NOT_FOUND", "Категория не найдена");
  if (await db.weightCategory.findFirst({ where: { id: { not: id }, gender: before.gender, ageGroupId: before.ageGroupId, label: input.label } })) return fail("CONFLICT", "Проверьте поля формы", { label: "Такая категория уже есть" });
  const data = { label: input.label, minKg: input.minKg, maxKg: input.maxKg ?? null };
  await db.weightCategory.update({ where: { id }, data });
  await audit(db, { actorId: actor.id, actorRole: actor.role, action: "category.updated", entity: "WeightCategory", entityId: id, diff: diffOf({ label: before.label, minKg: Number(before.minKg), maxKg: before.maxKg === null ? null : Number(before.maxKg) }, data) });
  return ok(null);
}
const withActor = { actor: { select: { firstName: true, lastName: true } } } as const;
export const auditFor = (entity: string, entityId: string) => db.auditLog.findMany({ where: { entity, entityId }, orderBy: { createdAt: "desc" }, take: 20, include: withActor });
export const recentAudit = (take = 30) => db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take, include: withActor });
export const listPages = () => db.staticPage.findMany({ where: { slug: { in: [...PAGE_SLUGS] } }, orderBy: { title: "asc" }, select: { slug: true, title: true, updatedAt: true } });
export async function getEditablePage(slug: string) {
  const page = await db.staticPage.findUnique({ where: { slug } });
  return page && { title: page.title, blocks: blocksSchema.parse(page.blocks) };
}
