import type { Metadata } from "next";
import { bulkPreordersAction } from "@/app/(app)/admin/actions";
import { BulkConfirm } from "@/components/admin/bulk-confirm";
import { requirePage } from "@/lib/auth/guards";
import { fullName } from "@/lib/format";
import { PREORDER_DONE, PREORDER_OPS, preorderBulkSchema, previewPreorders } from "@/lib/merch/service";
import type { SearchParams } from "@/lib/paging";

export const metadata: Metadata = { title: "Подтверждение" };

export default async function ConfirmPreordersPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePage("/admin/merch", "ADMIN");
  const { op, ids } = preorderBulkSchema.safeParse(await searchParams).data ?? { op: "CONFIRMED" as const, ids: [] };
  const orders = await previewPreorders(ids);
  return <BulkConfirm title={PREORDER_OPS[op]} done={PREORDER_DONE[op]} op={op} back="/admin/merch" action={bulkPreordersAction} danger={op === "CANCELLED"} items={orders.map((o) => ({ id: o.id, text: `${o.variant.product.title}, ${o.variant.size}, ${o.quantity} шт.`, note: fullName(o.user) }))} />;
}
