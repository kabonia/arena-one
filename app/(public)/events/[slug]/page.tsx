import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Accent, SectionTitle } from "@/components/brand/section-title";
import { Price } from "@/components/events/price";
import { Program } from "@/components/events/program";
import { SeatsLeft } from "@/components/events/seats-left";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/status";
import { today } from "@/lib/dates";
import { getEventBySlug } from "@/lib/events/queries";
import { APPLY_LABELS, EVENT_GENDER_LABELS, EVENT_TYPE_LABELS } from "@/lib/events/schema";
import { formatDateRange, formatMoney, formatWeekday } from "@/lib/format";
import { AGE_GROUP_CODES, AGE_GROUPS, AGE_RANGE_TEXT } from "@/lib/judo/age-groups";

export const revalidate = 60;
export const generateStaticParams = () => [];
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await getEventBySlug((await params).slug);
  return event ? { title: event.title, description: event.description, openGraph: { images: [event.coverImage] } } : {};
}

export default async function EventPage({ params }: Props) {
  const event = await getEventBySlug((await params).slug);
  if (!event) notFound();
  const start = new Date(event.startDate);
  const open = start > today();
  const facts = [
    ["Даты", `${formatDateRange(start, new Date(event.endDate))}, старт: ${formatWeekday(start)}`], ["Место", `${event.city}. ${event.address}`],
    ["Возраст", event.group ? AGE_GROUPS[event.group].label : `${AGE_RANGE_TEXT}, группы ${AGE_GROUP_CODES.join(", ")}`], ["Участники", EVENT_GENDER_LABELS[event.gender]], ["Уровень", event.level],
  ];
  return (
    <>
      <div className="on-dark bg-navy">
        <div className="diagonal relative">
          <Image src={event.coverImage} alt="" fill priority sizes="100vw" className="object-cover object-[50%_25%] opacity-60" />
          <div className="shell over-diagonal flex min-h-[24rem] flex-col justify-end pb-8 pt-20 md:min-h-[30rem]">
            <p className="caps mb-3">{EVENT_TYPE_LABELS[event.type]} / {event.city}</p>
            <h1 className="display max-w-[14ch] text-6xl md:text-8xl">{event.title}</h1>
          </div>
        </div>
      </div>
      <div className="shell grid gap-12 py-10 pb-32 md:pb-16 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-14">
          <p className="max-w-[60ch] text-xl leading-relaxed">{event.description}</p>
          <dl className="border-t border-line">{facts.map(([k, v]) => <div key={k} className="grid grid-cols-[7rem_1fr] gap-4 border-b border-line py-3"><dt className="text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
          <section><SectionTitle number="01">Что <Accent>входит</Accent></SectionTitle><ul className="grid gap-x-8 sm:grid-cols-2">{event.included.map((i) => <li key={i} className="flex gap-3 border-b border-line py-3 text-lg"><span className="font-black text-accent" aria-hidden>/</span>{i}</li>)}</ul></section>
          <section><SectionTitle number="02">Программа <Accent>по дням</Accent></SectionTitle>{event.program.length ? <Program items={event.program} startDate={start} /> : <p className="text-muted">Программу опубликуем ближе к старту.</p>}</section>
          <section><SectionTitle number="03">Тренеры</SectionTitle>{event.coaches.length ? <ul>{event.coaches.map((c) => <li key={c.id} className="border-t border-line py-4"><p className="display text-2xl">{c.name}</p><p className="font-semibold">{c.role}</p><p className="mt-1 max-w-[60ch] text-muted">{c.bio}</p></li>)}</ul> : <p className="text-muted">Состав тренеров объявим позже.</p>}</section>
        </div>
        <aside className="hidden lg:block"><div className="sticky top-24 space-y-5 border-t-[3px] border-blue bg-surface p-6"><Price {...event} /><SeatsLeft free={event.free} />{open ? <Button asChild size="full"><Link href={`/apply/${event.id}`}>{APPLY_LABELS[event.type]}</Link></Button> : <Notice tone="info">Приём заявок закрыт</Notice>}</div></aside>
      </div>
      <div className="fixed inset-x-0 bottom-[calc(4.1rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-bg md:bottom-0 lg:hidden">
        <div className="shell flex items-center justify-between gap-4 py-3">
          <div className="leading-tight"><p className="text-xl font-extrabold">{formatMoney(event.price)}</p><p className="text-[0.9375rem] text-muted">{event.free ? `Свободно: ${event.free}` : "Лист ожидания"}</p></div>
          {open ? <Button asChild><Link href={`/apply/${event.id}`}>{APPLY_LABELS[event.type]}</Link></Button> : <span className="font-semibold">Приём заявок закрыт</span>}
        </div>
      </div>
    </>
  );
}
