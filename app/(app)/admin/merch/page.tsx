import type { Metadata } from "next";
import { BulkForm, BulkRow, ListTools } from "@/components/admin/list-tools";
import { ProductForm } from "@/components/admin/product-form";
import { SectionTitle } from "@/components/brand/section-title";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { Status } from "@/components/ui/status";
import { requirePage } from "@/lib/auth/guards";
import { formatDateTime, formatMoney, formatPhone, fullName } from "@/lib/format";
import { adminProducts, listPreorders, MERCH_IMAGES, PREORDER_OPS, PREORDER_STATUS, preorderFilterSchema } from "@/lib/merch/service";
import type { SearchParams } from "@/lib/paging";

export const metadata: Metadata = { title: "Мерч" };
const IMAGES = Object.entries(MERCH_IMAGES).map(([value, label]) => ({ value, label }));

export default async function AdminMerchPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePage("/admin/merch", "ADMIN");
  const filter = preorderFilterSchema.parse(await searchParams);
  const [{ items, pages }, products] = await Promise.all([listPreorders(filter), adminProducts()]);
  return (
    <div className="space-y-14">
      <section>
        <SectionTitle as="h1">Предзаказы</SectionTitle>
        <ListTools action="/admin/merch" q={filter.q} placeholder="Фамилия или товар" selects={[{ name: "status", label: "Статус", value: filter.status, options: [{ value: "", label: "Все" }, ...Object.entries(PREORDER_STATUS).map(([value, s]) => ({ value, label: s.label }))] }]} />
        {items.length ? <BulkForm action="/admin/merch/confirm" ops={PREORDER_OPS}>{items.map((o) => (
          <BulkRow key={o.id} id={o.id} name={`${o.variant.product.title}, ${fullName(o.user)}`}><div className="flex flex-col items-start gap-2 sm:flex-row sm:justify-between"><div className="min-w-0"><p className="text-lg font-bold">{o.variant.product.title}, {o.variant.size}, {o.quantity} шт.</p><p className="break-words text-muted">{fullName(o.user)}, {o.user.phone ? formatPhone(o.user.phone) : o.user.email}</p><p className="text-muted">{formatMoney(o.quantity * o.variant.product.price)}, {formatDateTime(o.createdAt)}</p></div><Status tone={PREORDER_STATUS[o.status].tone}>{PREORDER_STATUS[o.status].label}</Status></div></BulkRow>
        ))}</BulkForm> : <EmptyState title="Предзаказов нет" text="Они появятся, когда спортсмены выберут размер на витрине." />}
        <Pagination page={filter.page} pages={pages} base="/admin/merch" params={filter} />
      </section>
      <section className="max-w-3xl">
        <SectionTitle>Товары</SectionTitle>
        <div className="border-b border-line">{[...products, null].map((p) => (
          <details key={p?.id ?? "new"} className="border-t border-line"><summary className="flex min-h-14 cursor-pointer items-center justify-between gap-3 font-semibold"><span>{p ? `${p.title}, ${formatMoney(p.price)}` : "Добавить товар"}</span>{p && !p.published && <Status tone="info">Скрыт</Status>}</summary><ProductForm product={p ?? undefined} images={IMAGES} /></details>
        ))}</div>
      </section>
    </div>
  );
}
