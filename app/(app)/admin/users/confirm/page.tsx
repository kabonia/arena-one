import type { Metadata } from "next";
import { bulkUsersAction } from "@/app/(app)/admin/actions";
import { BulkConfirm } from "@/components/admin/bulk-confirm";
import { previewUsers, ROLE_LABELS, USER_DONE, USER_OPS, userBulkSchema } from "@/lib/admin/users";
import { requirePage } from "@/lib/auth/guards";
import { fullName } from "@/lib/format";
import type { SearchParams } from "@/lib/paging";

export const metadata: Metadata = { title: "Подтверждение" };

export default async function ConfirmUsersPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePage("/admin/users", "ADMIN");
  const { op, ids } = userBulkSchema.safeParse(await searchParams).data ?? { op: "block" as const, ids: [] };
  const users = await previewUsers(ids);
  return <BulkConfirm title={USER_OPS[op]} done={USER_DONE[op]} op={op} back="/admin/users" action={bulkUsersAction} danger={op === "block"} warning={op === "block" ? "Люди сразу выйдут из кабинета на всех устройствах." : undefined} items={users.map((u) => ({ id: u.id, text: fullName(u), note: ROLE_LABELS[u.role] }))} />;
}
