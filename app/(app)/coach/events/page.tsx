import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { SectionTitle } from "@/components/brand/section-title";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Status } from "@/components/ui/status";
import { requirePage } from "@/lib/auth/guards";
import { coachEvents } from "@/lib/coach/service";
import { today } from "@/lib/dates";
import { count, formatDateRange } from "@/lib/format";

export const metadata: Metadata = { title: "Сборы" };

export default async function CoachEventsPage() {
  const actor = await requirePage("/coach/events", "COACH", "ADMIN");
  const events = await coachEvents(actor);
  const now = today();
  return (
    <>
      <SectionTitle as="h1">Сборы и турниры</SectionTitle>
      {events.length ? <ul>{events.map((e) => (
        <li key={e.id} className="border-t border-line"><Link href={`/coach/events/${e.id}`} className="flex items-center justify-between gap-4 py-4 hover:text-accent">
          <span className="space-y-1"><span className="block text-lg font-bold">{e.title}</span><span className="block text-muted">{e.city}, {formatDateRange(e.startDate, e.endDate)}, {count(e._count.bookings, ["участник", "участника", "участников"])}</span>{e.startDate <= now && e.endDate >= now && <Status tone="ok">Идёт сейчас</Status>}</span>
          <ChevronRight className="size-6 shrink-0 text-accent" aria-hidden />
        </Link></li>
      ))}</ul> : <EmptyState title="Вас ещё не назначили" text="Тренеров на сбор назначает администратор." action={<Button asChild variant="outline"><Link href="/events">Открыть календарь</Link></Button>} />}
    </>
  );
}
