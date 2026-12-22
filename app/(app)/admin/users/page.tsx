import type { Metadata } from "next";
import Link from "next/link";
import { inviteStaffAction } from "@/app/(app)/admin/actions";
import { BulkForm, BulkRow, ListTools } from "@/components/admin/list-tools";
import { SectionTitle } from "@/components/brand/section-title";
import { ActionForm, FormInput, FormSelect, SubmitButton } from "@/components/forms/action-form";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { Status } from "@/components/ui/status";
import { listUsers, ROLE_LABELS, USER_OPS, userListSchema, USER_STATUS } from "@/lib/admin/users";
import { requirePage } from "@/lib/auth/guards";
import { fullName } from "@/lib/format";
import type { SearchParams } from "@/lib/paging";

export const metadata: Metadata = { title: "Люди" };

export default async function UsersPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePage("/admin/users", "ADMIN");
  const filter = userListSchema.parse(await searchParams);
  const { items, pages } = await listUsers(filter);
  const all = { value: "", label: "Все" };
  return (
    <>
      <SectionTitle as="h1">Люди</SectionTitle>
      <ListTools action="/admin/users" q={filter.q} placeholder="Имя, фамилия или email" selects={[
        { name: "role", label: "Роль", value: filter.role, options: [all, ...(["ATHLETE", "PARENT", "COACH", "ADMIN"] as const).map((r) => ({ value: r, label: ROLE_LABELS[r] }))] },
        { name: "status", label: "Статус", value: filter.status, options: [all, ...Object.entries(USER_STATUS).map(([value, s]) => ({ value, label: s.label }))] },
        { name: "sort", label: "Порядок", value: filter.sort, options: [{ value: "name", label: "По фамилии" }, { value: "new", label: "Сначала новые" }] },
      ]} />
      {items.length ? <BulkForm action="/admin/users/confirm" ops={USER_OPS}>{items.map((u) => (
        <BulkRow key={u.id} id={u.id} name={fullName(u)}><div className="flex flex-col items-start gap-2 sm:flex-row sm:justify-between"><div className="min-w-0"><Link href={`/admin/users/${u.id}`} className="inline-flex min-h-9 items-center text-lg font-bold hover:text-accent">{fullName(u)}</Link><p className="break-words text-muted">{ROLE_LABELS[u.role]}, {u.email}</p></div><Status tone={USER_STATUS[u.status].tone}>{USER_STATUS[u.status].label}</Status></div></BulkRow>
      ))}</BulkForm> : <EmptyState title="Никого не нашли" text="Проверьте написание или снимите фильтры." />}
      <Pagination page={filter.page} pages={pages} base="/admin/users" params={filter} />
      <section className="mt-14 max-w-2xl"><SectionTitle lead="Придёт письмо со ссылкой, пароль человек задаст сам.">Пригласить</SectionTitle>
        <ActionForm action={inviteStaffAction} success="Приглашение создано" resetOnSuccess label="Приглашение сотрудника">
          <div className="grid gap-5 sm:grid-cols-2"><FormInput name="firstName" label="Имя" /><FormInput name="lastName" label="Фамилия" /><FormInput name="email" type="email" label="Email" /><FormSelect id="invite-role" name="role" label="Роль" options={[{ value: "COACH", label: "Тренер" }, { value: "ADMIN", label: "Администратор" }]} /></div>
          <SubmitButton>Отправить приглашение</SubmitButton>
        </ActionForm>
      </section>
    </>
  );
}
