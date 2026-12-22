import "server-only";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { unstable_cache } from "next/cache";
import { squash, transliterate } from "@/lib/agent/normalize";
import { audit, diffOf } from "@/lib/audit";
import type { Actor } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { pageField, pagesOf, searchField, skipTake } from "@/lib/paging";
import { fail, ok, type Result } from "@/lib/result";

export const MERCH_TAG = "merch";
export const PREORDER_STATUS = { NEW: { label: "Новый", tone: "info" }, CONFIRMED: { label: "Подтверждён", tone: "ok" }, CANCELLED: { label: "Отменён", tone: "error" } } as const;
export const MERCH_IMAGES = { tee: "Футболка", shorts: "Шорты", towel: "Полотенце", bag: "Сумка" } as const;
const imagePath = (code: string) => `/merch/${code}.webp`;

const include = { variants: { orderBy: { sort: "asc" } } } as const;
export const listProducts = unstable_cache(() => db.merchProduct.findMany({ where: { published: true }, orderBy: { sort: "asc" }, include }), ["merch-list"], { revalidate: 60, tags: [MERCH_TAG] });
export const getProduct = unstable_cache((slug: string) => db.merchProduct.findFirst({ where: { slug, published: true }, include }), ["merch-item"], { revalidate: 60, tags: [MERCH_TAG] });

export const preorderSchema = z.object({ variantId: z.string({ error: "Выбери размер" }).min(1, "Выбери размер"), quantity: z.coerce.number({ error: "Сколько штук?" }).int().min(1, "Хотя бы 1").max(5, "Не больше 5 за раз") });
export async function createPreorder(actor: Actor, input: z.output<typeof preorderSchema>): Promise<Result<{ id: string }>> {
  const variant = await db.merchVariant.findFirst({ where: { id: input.variantId, product: { published: true } } });
  if (!variant) return fail("NOT_FOUND", "Этого размера больше нет");
  const open = await db.preorder.count({ where: { userId: actor.id, status: "NEW" } });
  if (open >= 10) return fail("CONFLICT", "У тебя уже 10 открытых предзаказов. Дождись ответа по ним.");
  return ok({ id: (await db.preorder.create({ data: { userId: actor.id, ...input } })).id });
}
export const myPreorders = (userId: string) => db.preorder.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 20, include: { variant: { include: { product: { select: { title: true, price: true } } } } } });

export const productSchema = z.object({
  title: z.string({ error: "Укажите название" }).trim().min(1).max(100), description: z.string({ error: "Добавьте описание" }).trim().min(1).max(1000), price: z.coerce.number({ error: "Укажите цену" }).int().min(1).max(1_000_000), image: z.enum(["tee", "shorts", "towel", "bag"]),
  sizes: z.string({ error: "Укажите размеры" }).transform((v) => [...new Set(v.split(",").map(squash).filter(Boolean))]).pipe(z.array(z.string().max(20)).min(1, "Хотя бы один размер").max(20)), published: z.literal("on").optional().transform((v) => v === "on"),
});
export async function saveProduct(actor: Actor, id: string | null, { sizes, image, ...rest }: z.output<typeof productSchema>): Promise<Result<null>> {
  const data = { ...rest, image: imagePath(image) };
  return db.$transaction(async (tx) => {
    const before = id ? await tx.merchProduct.findUnique({ where: { id }, include: { variants: { include: { _count: { select: { preorders: true } } } } } }) : null;
    if (id && !before) return fail("NOT_FOUND", "Товар не найден");
    const gone = before?.variants.filter((v) => !sizes.includes(v.size)) ?? [];
    const ordered = gone.filter((v) => v._count.preorders);
    if (ordered.length) return fail("CONFLICT", "Проверьте поля формы", { sizes: `Есть предзаказы на размер ${ordered.map((v) => v.size).join(", ")}, убрать нельзя` });
    const base = transliterate(rest.title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item";
    const slug = before?.slug ?? ((await tx.merchProduct.findUnique({ where: { slug: base } })) ? `${base}-${Date.now().toString(36)}` : base);
    const product = before ? await tx.merchProduct.update({ where: { id: before.id }, data }) : await tx.merchProduct.create({ data: { ...data, slug, sort: await tx.merchProduct.count() } });
    await tx.merchVariant.deleteMany({ where: { id: { in: gone.map((v) => v.id) } } });
    for (const [sort, size] of sizes.entries()) await tx.merchVariant.upsert({ where: { productId_size: { productId: product.id, size } }, create: { productId: product.id, size, sort }, update: { sort } });
    await audit(tx, { actorId: actor.id, actorRole: actor.role, action: before ? "merch.updated" : "merch.created", entity: "MerchProduct", entityId: product.id, diff: diffOf(before ? { ...before, sizes: before.variants.map((v) => v.size).sort() } : {}, { ...data, sizes: [...sizes].sort() }) });
    return ok(null);
  });
}
export async function deleteProduct(actor: Actor, id: string): Promise<Result<null>> {
  if (await db.preorder.count({ where: { variant: { productId: id } } })) return fail("CONFLICT", "На товар есть предзаказы. Снимите его с витрины вместо удаления.");
  const { count } = await db.merchProduct.deleteMany({ where: { id } });
  if (!count) return fail("NOT_FOUND", "Товар не найден");
  await audit(db, { actorId: actor.id, actorRole: actor.role, action: "merch.deleted", entity: "MerchProduct", entityId: id, diff: {} });
  return ok(null);
}

export const preorderFilterSchema = z.object({ status: z.enum(["NEW", "CONFIRMED", "CANCELLED"]).optional().catch(undefined), q: searchField, page: pageField });
export async function listPreorders(f: z.output<typeof preorderFilterSchema>) {
  const has = { contains: f.q, mode: "insensitive" as const };
  const where: Prisma.PreorderWhereInput = { ...(f.status ? { status: f.status } : {}), ...(f.q ? { OR: [{ user: { lastName: has } }, { variant: { product: { title: has } } }] } : {}) };
  const [items, total] = await Promise.all([db.preorder.findMany({ where, orderBy: { createdAt: "desc" }, ...skipTake(f.page), include: { user: { select: { firstName: true, lastName: true, email: true, phone: true } }, variant: { include: { product: { select: { title: true, price: true } } } } } }), db.preorder.count({ where })]);
  return { items, total, pages: pagesOf(total) };
}
export const adminProducts = () => db.merchProduct.findMany({ orderBy: { sort: "asc" }, include });

export const preorderBulkSchema = z.object({ op: z.enum(["CONFIRMED", "CANCELLED"], { error: "Выберите действие" }), ids: z.union([z.string(), z.array(z.string())], { error: "Отметьте предзаказы" }).transform((v) => [v].flat()).pipe(z.array(z.string()).min(1).max(100)) });
export const PREORDER_OPS = { CONFIRMED: "Подтвердить", CANCELLED: "Отменить" } as const;
export const PREORDER_DONE = { CONFIRMED: "Предзаказы подтверждены", CANCELLED: "Предзаказы отменены" } as const;
export const previewPreorders = (ids: string[]) => db.preorder.findMany({ where: { id: { in: ids } }, include: { user: { select: { firstName: true, lastName: true } }, variant: { include: { product: { select: { title: true } } } } } });
export async function applyToPreorders(actor: Actor, { op, ids }: z.output<typeof preorderBulkSchema>): Promise<Result<{ count: number }>> {
  return db.$transaction(async (tx) => {
    const orders = await tx.preorder.findMany({ where: { id: { in: ids }, status: { not: op } } });
    for (const o of orders) {
      await tx.preorder.update({ where: { id: o.id }, data: { status: op } });
      await audit(tx, { actorId: actor.id, actorRole: actor.role, action: "preorder.status", entity: "Preorder", entityId: o.id, diff: { status: [o.status, op] } });
    }
    return ok({ count: orders.length });
  });
}
