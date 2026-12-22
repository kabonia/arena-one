import type { Metadata } from "next";
import Link from "next/link";
import { ListTools } from "@/components/admin/list-tools";
import { SectionTitle } from "@/components/brand/section-title";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { Status } from "@/components/ui/status";
import { Strip } from "@/components/ui/strip";
import { listApplications, reviewFilterSchema } from "@/lib/applications/queries";
import { APPLICATION_STATUS } from "@/lib/applications/schema";
import { requirePage } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/format";
import type { SearchParams } from "@/lib/paging";

export const metadata: Metadata = { title: "Заявки" };
const TABS = [["review", "Ждут"], ["waitlist", "Лист ожидания"], ["done", "Решены"], ["all", "Все"]] as const;

export default async function ReviewPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePage("/admin/review", "ADMIN");
  const filter = reviewFilterSchema.parse(await searchParams);
  const { items, pages, waiting } = await listApplications(filter);
  return (
    <>
      <SectionTitle as="h1">Заявки</SectionTitle>
      <Strip as="nav" aria-label="Статус заявок" className="mb-5">{TABS.map(([tab, label]) => <Link key={tab} href={`/admin/review?tab=${tab}`} aria-current={filter.tab === tab ? "page" : undefined} className="flex min-h-11 shrink-0 items-center border-2 border-line px-3.5 font-semibold aria-[current]:border-blue aria-[current]:bg-blue aria-[current]:text-white">{label}{tab === "review" && waiting > 0 && ` (${waiting})`}</Link>)}</Strip>
      <ListTools action="/admin/review" q={filter.q} placeholder="Фамилия или мероприятие" hidden={{ tab: filter.tab }} selects={[{ name: "sort", label: "Порядок", value: filter.sort, options: [{ value: "old", label: "Сначала старые" }, { value: "new", label: "Сначала новые" }] }]} />
      {items.length ? <ul className="border-b border-line">{items.map((a) => (
        <li key={a.id} className="relative border-t border-line py-4">
          <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="text-lg font-bold"><Link href={`/admin/review/${a.id}`} className="after:absolute after:inset-0 hover:text-accent">{a.name || "Без имени"}</Link></h2><Status tone={APPLICATION_STATUS[a.status]!.tone}>{APPLICATION_STATUS[a.status]!.label}</Status></div>
          <p className="text-muted">{a.event}, подана {formatDateTime(a.createdAt)}</p>{a.reasons.length > 0 && <p className="mt-1">{a.reasons.join(". ")}</p>}
        </li>
      ))}</ul> : <EmptyState title={filter.tab === "review" && !filter.q ? "Очередь пуста" : "Ничего не нашли"} text={filter.tab === "review" && !filter.q ? "Агент справился сам. Новые спорные заявки появятся здесь." : "Измените поиск или статус."} />}
      <Pagination page={filter.page} pages={pages} base="/admin/review" params={filter} />
    </>
  );
}
