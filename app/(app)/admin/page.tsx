import type { Metadata } from "next";
import Link from "next/link";
import { BulkForm, BulkRow, ListTools } from "@/components/admin/list-tools";
import { SectionTitle } from "@/components/brand/section-title";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { Status } from "@/components/ui/status";
import { EVENT_OPS, eventListSchema, listAdminEvents } from "@/lib/admin/events";
import { requirePage } from "@/lib/auth/guards";
import { count, formatDateRange } from "@/lib/format";
import type { SearchParams } from "@/lib/paging";

export const metadata: Metadata = { title: "Мероприятия" };

export default async function AdminEventsPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePage("/admin", "ADMIN");
  const filter = eventListSchema.parse(await searchParams);
  const { items, pages } = await listAdminEvents(filter);
  return (
    <>
      <SectionTitle as="h1" action={<Button asChild><Link href="/admin/events/new">Создать</Link></Button>}>События</SectionTitle>
      <ListTools action="/admin" q={filter.q} placeholder="Название или город" selects={[
        { name: "state", label: "Статус", value: filter.state, options: [{ value: "all", label: "Все" }, { value: "published", label: "Опубликованы" }, { value: "draft", label: "Черновики" }] },
        { name: "sort", label: "Порядок", value: filter.sort, options: [{ value: "new", label: "Сначала поздние" }, { value: "old", label: "Сначала ранние" }] },
      ]} />
      {items.length ? (
        <BulkForm action="/admin/events/confirm" ops={EVENT_OPS}>
          {items.map((e) => (
            <BulkRow key={e.id} id={e.id} name={e.title}>
              <div className="flex flex-col items-start gap-2 sm:flex-row sm:justify-between">
                <div><Link href={`/admin/events/${e.id}`} className="inline-flex min-h-9 items-center text-lg font-bold hover:text-accent">{e.title}</Link>
                  <p className="text-muted">{e.city}, {formatDateRange(e.startDate, e.endDate)}</p><p className="text-muted">Занято {e._count.bookings} из {e.capacity}{e._count.applications > 0 && <>, <Link className="font-semibold text-accent underline-offset-4 hover:underline" href={`/admin/review?q=${encodeURIComponent(e.title)}`}>ждёт решения: {count(e._count.applications, ["заявка", "заявки", "заявок"])}</Link></>}</p></div>
                {e.published ? <Status tone="ok">Опубликовано</Status> : <Status tone="info">Черновик</Status>}
              </div>
            </BulkRow>
          ))}
        </BulkForm>
      ) : <EmptyState title="Ничего не нашли" text="Измените поиск или создайте мероприятие." action={<Button asChild><Link href="/admin/events/new">Создать мероприятие</Link></Button>} />}
      <Pagination page={filter.page} pages={pages} base="/admin" params={filter} />
    </>
  );
}
