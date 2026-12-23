import type { Metadata } from "next";
import Link from "next/link";
import { CalendarHero } from "@/components/events/calendar-hero";
import { EventCard } from "@/components/events/event-card";
import { EventFilters } from "@/components/events/event-filters";
import { NoEvents } from "@/components/events/no-events";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { listCities, listEvents } from "@/lib/events/queries";
import { activeFilters, eventFilterSchema } from "@/lib/events/schema";
import { count } from "@/lib/format";

export const metadata: Metadata = { title: "Календарь", description: "Сборы, турниры, семинары и аттестации по дзюдо." };

export default async function EventsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filter = eventFilterSchema.parse(await searchParams);
  const [{ items, total, pages }, cities] = await Promise.all([listEvents(filter), listCities()]);
  if (!total && !activeFilters(filter)) return <><CalendarHero /><div className="shell py-8"><NoEvents /></div></>;
  return (
    <>
      <CalendarHero />
      <div className="shell py-8">
        <EventFilters filter={filter} cities={cities} />
        <p className="mb-5 text-muted" role="status">{total ? `Нашли ${count(total, ["мероприятие", "мероприятия", "мероприятий"])}` : "Ничего не нашли"}</p>
        {items.length ? <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{items.map((e, i) => <EventCard key={e.id} event={e} priority={i === 0} as="h2" />)}</div>
          : <EmptyState title="Под такой фильтр ничего нет" text="Попробуй другие даты или убери вес и город." action={<Button asChild><Link href="/events">Сбросить фильтры</Link></Button>} />}
        <Pagination page={filter.page} pages={pages} base="/events" params={filter} />
      </div>
    </>
  );
}
