import Image from "next/image";
import Link from "next/link";
import { Accent, SectionTitle } from "@/components/brand/section-title";
import { SampleNote } from "@/components/content/blocks";
import { EventCard } from "@/components/events/event-card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Stat } from "@/components/ui/stat";
import { getPage } from "@/lib/content/queries";
import { publicStats, upcomingEvents } from "@/lib/events/queries";
import { count, formatDateRange, formatMoney, plural } from "@/lib/format";

export const revalidate = 60;

export default async function HomePage() {
  const [stats, events, camps, page] = await Promise.all([publicStats(), upcomingEvents(), upcomingEvents("CAMP"), getPage("home")]);
  const [money, medals, spend] = page.blocks;
  const camp = camps[0];
  return (
    <>
      <section className="on-dark diagonal bg-navy">
        {/* На широком экране фигуры стоят справа от текста, а не под ним */}
        <div className="absolute inset-y-0 right-0 w-full md:w-[66%]">
          <Image src="/covers/tatami.webp" alt="" fill priority sizes="(min-width: 768px) 66vw, 100vw" className="object-cover object-[60%_70%] opacity-55 lg:opacity-85" />
          <div className="absolute inset-0 hidden bg-linear-to-r from-navy to-transparent to-60% md:block lg:to-35%" />
        </div>
        <div className="shell over-diagonal flex min-h-[min(38rem,calc(100svh-8rem))] flex-col justify-end gap-6 pb-10 pt-16 md:min-h-[36rem] md:justify-center">
          <h1 className="display max-w-[11ch] text-[4.25rem] md:text-8xl lg:text-9xl">Готовься сегодня. Побеждай <Accent>завтра</Accent></h1>
          <p className="max-w-[40ch] text-lg">Сборы, турниры и семинары по дзюдо в Сочи. От дзюдоистов для дзюдоистов.</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            {camp && <Button asChild><Link href={`/apply/${camp.id}`}>Записаться на сбор</Link></Button>}
            <Button asChild variant="outline"><Link href="/events">Открыть календарь</Link></Button>
          </div>
          {camp && <p className="text-muted">Ближайший сбор: {camp.city}, {formatDateRange(new Date(camp.startDate), new Date(camp.endDate))}, {formatMoney(camp.price)}, {count(camp.free, ["место", "места", "мест"])}</p>}
        </div>
      </section>

      <section className="shell py-14" aria-label="Arena One в цифрах">
        <dl className="grid grid-cols-2 gap-6 md:grid-cols-4">
          <Stat value={stats.camps} label={`${plural(stats.camps, ["сбор", "сбора", "сборов"])} в календаре`} /><Stat value={stats.athletes} label={`${plural(stats.athletes, ["спортсмен", "спортсмена", "спортсменов"])} на сборах`} /><Stat value={stats.cities} label={`${plural(stats.cities, ["город", "города", "городов"])}, откуда приезжают`} />
          {medals?.type === "figures" && medals.items[0] && <Stat value={medals.items[0].value} label={medals.sample ? "медалей (пример)" : medals.items[0].label} />}
        </dl>
      </section>

      <section className="shell py-10">
        <SectionTitle number="01" action={<Link href="/events" className="hidden min-h-11 items-center font-bold text-accent hover:underline sm:flex">Весь календарь</Link>}>Скоро на <Accent>татами</Accent></SectionTitle>
        {events.length ? <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{events.map((e) => <EventCard key={e.id} event={e} />)}</div>
          : <EmptyState title="Новые даты готовим" text="Как только утвердим расписание, мероприятия появятся здесь." action={<Button asChild variant="outline"><Link href="/about">Узнать о сборах</Link></Button>} />}
      </section>

      <section className="on-dark mt-10 bg-navy">
        <div className="shell py-16">
          <SectionTitle number="02">Часть прибыли — на <Accent>развитие дзюдо</Accent></SectionTitle>
          <div className="grid gap-12 lg:grid-cols-2">
            {money?.type === "figures" && <div><p className="mb-8 max-w-[56ch] text-lg">{money.body}</p><dl className="grid grid-cols-1 gap-6 sm:grid-cols-3">{money.items.map((f) => <Stat key={f.label} {...f} />)}</dl>{money.sample && <SampleNote />}</div>}
            {spend?.type === "list" && <div><h3 className="mb-2 text-xl font-bold">{spend.title}</h3><ul>{spend.items.map((i) => <li key={i} className="flex gap-3 border-b border-line py-3.5 text-lg leading-snug"><span className="font-black text-accent" aria-hidden>/</span>{i}</li>)}</ul></div>}
          </div>
          <Button asChild variant="outline" className="mt-10"><Link href="/goals">Посмотреть цели и задачи</Link></Button>
        </div>
      </section>
    </>
  );
}
