import { CalendarDays, MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { SeatsLeft } from "@/components/events/seats-left";
import type { EventCard as Event } from "@/lib/events/queries";
import { EVENT_TYPE_LABELS } from "@/lib/events/schema";
import { formatDateRange, formatMoney } from "@/lib/format";

export function EventCard({ event, priority, as: Heading = "h3" }: { event: Event; priority?: boolean; as?: "h2" | "h3" }) {
  return (
    <article className="cut-card group relative flex flex-col">
      <div className="diagonal relative m-px aspect-[16/9] bg-navy">
        <Image src={event.coverImage} alt="" fill priority={priority} sizes="(min-width: 1280px) 384px, (min-width: 768px) 50vw, 100vw" className="object-cover" />
        <span className="caps absolute left-0 top-0 bg-navy px-3 py-2 text-white">{EVENT_TYPE_LABELS[event.type]}{event.group ? ` / ${event.group}` : ""}</span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <Heading className="display text-3xl"><Link href={`/events/${event.slug}`} className="after:absolute after:inset-0 group-hover:text-accent focus-visible:outline-offset-4">{event.title}</Link></Heading>
        <ul className="space-y-1.5 text-muted">
          <li className="flex items-center gap-2"><CalendarDays className="size-5 shrink-0" aria-hidden />{formatDateRange(new Date(event.startDate), new Date(event.endDate))}</li>
          <li className="flex items-center gap-2"><MapPin className="size-5 shrink-0" aria-hidden />{event.city}</li>
        </ul>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pr-3 pt-2"><span className="text-xl font-extrabold">{formatMoney(event.price)}</span><SeatsLeft free={event.free} /></div>
      </div>
    </article>
  );
}
