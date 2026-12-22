import { describe, expect, it } from "vitest";
import { bulkPreordersAction, deleteProductAction, saveProductAction } from "@/app/(app)/admin/actions";
import { preorderAction } from "@/app/(public)/merch/actions";
import { auditFor } from "@/lib/admin/content";
import { db } from "@/lib/db";
import { adminProducts, getProduct, listPreorders, listProducts, myPreorders, preorderFilterSchema, previewPreorders } from "@/lib/merch/service";
import { loginAs } from "@/tests/support/context";
import { formData, makeAthlete, makeUser } from "@/tests/support/factory";
import { redirectOf } from "@/tests/support/redirect";
import { unique } from "@/tests/support/unique";

const item = (over: Record<string, unknown> = {}) => ({ title: `Полотенце ${unique()}`, description: "Хлопок, 70×140", price: 1900, image: "towel", sizes: "S, M", published: true, ...over });
async function product(over: Record<string, unknown> = {}) {
  loginAs(await makeUser("ADMIN"));
  const data = item(over);
  expect(await saveProductAction(null, formData(data))).toEqual({ ok: true, data: null });
  return { data, row: await db.merchProduct.findFirstOrThrow({ where: { title: data.title as string }, include: { variants: { orderBy: { sort: "asc" } } } }) };
}

describe("витрина", () => {
  it("новый товар виден сразу, снятый с витрины нет", async () => {
    const { data, row } = await product();
    expect(row).toMatchObject({ image: "/merch/towel.webp", slug: expect.stringMatching(/^polotentse-/), variants: [{ size: "S" }, { size: "M" }] });
    expect((await listProducts()).map((p) => p.id)).toContain(row.id);
    await saveProductAction(row.id, formData({ ...data, published: undefined }));
    expect(await getProduct(row.slug)).toBeNull();
    expect((await adminProducts()).map((p) => p.id)).toContain(row.id);
    expect((await auditFor("MerchProduct", row.id)).map((a) => [a.action, a.diff])).toEqual([["merch.updated", { published: [true, false] }], ["merch.created", expect.any(Object)]]);
  });
  it("одинаковые названия не спорят за адрес", async () => {
    const { data } = await product();
    await saveProductAction(null, formData(data));
    const slugs = (await db.merchProduct.findMany({ where: { title: data.title } })).map((p) => p.slug);
    expect(new Set(slugs).size).toBe(2);
  });
});

describe("предзаказ", () => {
  it("спортсмен заказывает размер, админ подтверждает пачкой", async () => {
    const { data, row } = await product();
    const athlete = await makeAthlete({ lastName: `Заказов${unique().replace(/\d/g, "")}` });
    loginAs(athlete);
    const order = await preorderAction(formData({ variantId: row.variants[1]!.id, quantity: 2 }));
    expect(order).toMatchObject({ ok: true });
    const id = order.ok ? order.data.id : "";
    expect(await myPreorders(athlete.id)).toMatchObject([{ id, quantity: 2, status: "NEW", variant: { size: "M", product: { title: data.title } } }]);
    loginAs(await makeUser("ADMIN"));
    expect(await previewPreorders([id])).toMatchObject([{ user: { lastName: athlete.lastName } }]);
    expect(await redirectOf(() => bulkPreordersAction(formData({ op: "CONFIRMED", ids: [id] })))).toBe("/admin/merch");
    const find = async (f: object) => (await listPreorders(preorderFilterSchema.parse(f))).items.map((p) => p.id);
    expect(await find({ q: athlete.lastName, status: "CONFIRMED" })).toEqual([id]);
    expect(await find({ q: data.title, status: "NEW" })).toEqual([]);
    expect(await auditFor("Preorder", id)).toMatchObject([{ action: "preorder.status", diff: { status: ["NEW", "CONFIRMED"] } }]);
  });
  it("не больше десяти открытых, снятый товар и чужой размер не заказать", async () => {
    const { data, row } = await product();
    const admin = await makeUser("ADMIN");
    loginAs(await makeAthlete());
    const order = () => preorderAction(formData({ variantId: row.variants[0]!.id, quantity: 1 }));
    for (let i = 0; i < 10; i++) expect((await order()).ok).toBe(true);
    expect(await order()).toMatchObject({ error: { code: "CONFLICT" } });
    expect(await preorderAction(formData({ variantId: "нет", quantity: 1 }))).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(await preorderAction(formData({ quantity: 6 }))).toMatchObject({ error: { fields: { variantId: "Выбери размер", quantity: "Не больше 5 за раз" } } });
    loginAs(admin);
    await saveProductAction(row.id, formData({ ...data, published: undefined }));
    loginAs(await makeAthlete());
    expect(await order()).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
  it("заказанный размер и товар не удалить, свободные можно", async () => {
    const { data, row } = await product({ sizes: "S, M, L" });
    const admin = await makeUser("ADMIN");
    loginAs(await makeAthlete());
    await preorderAction(formData({ variantId: row.variants[0]!.id, quantity: 1 }));
    loginAs(admin);
    expect(await saveProductAction(row.id, formData({ ...data, sizes: "M, XL" }))).toMatchObject({ error: { fields: { sizes: "Есть предзаказы на размер S, убрать нельзя" } } });
    expect((await saveProductAction(row.id, formData({ ...data, sizes: "XL, S" }))).ok).toBe(true);
    expect((await getProduct(row.slug))!.variants.map((v) => v.size)).toEqual(["XL", "S"]);
    expect(await deleteProductAction(row.id)).toMatchObject({ error: { code: "CONFLICT" } });
    const free = await product();
    expect(await deleteProductAction(free.row.id)).toEqual({ ok: true, data: null });
    expect(await deleteProductAction(free.row.id)).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(await saveProductAction("нет", formData(item()))).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
});
