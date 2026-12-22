import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { announceAction } from "@/app/(app)/coach/actions";
import { SectionTitle } from "@/components/brand/section-title";
import { Announcements } from "@/components/cabinet/announcements";
import { Leaderboard } from "@/components/cabinet/leaderboard";
import { AttendanceList } from "@/components/coach/attendance-list";
import { ActionForm, FormTextarea, SubmitButton } from "@/components/forms/action-form";
import { Strip } from "@/components/ui/strip";
import { getLeaderboard } from "@/lib/athletes/queries";
import { requirePage } from "@/lib/auth/guards";
import { eventRoster, ownsEvent } from "@/lib/coach/service";
import { addDays, daysBetween, isoDay, today } from "@/lib/dates";
import { formatDateRange, formatDayMonth, fullName } from "@/lib/format";

export const metadata: Metadata = { title: "Сбор" };
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ day?: string }> };

export default async function CoachEventPage({ params, searchParams }: Props) {
  const { id } = await params;
  const actor = await requirePage(`/coach/events/${id}`, "COACH", "ADMIN");
  if (!(await ownsEvent(actor, id))) redirect("/no-access");
  const event = await eventRoster(id);
  if (!event) notFound();
  const last = Math.min(daysBetween(event.startDate, today()), daysBetween(event.startDate, event.endDate));
  const days = Array.from({ length: Math.max(0, last + 1) }, (_, i) => addDays(event.startDate, i));
  const leaders = days.length ? await getLeaderboard(id) : null;
  const wanted = (await searchParams).day;
  const day = days.find((d) => isoDay(d) === wanted) ?? days.at(-1);
  return (
    <div className="space-y-14">
      <div><SectionTitle as="h1" lead={`${event.city}, ${formatDateRange(event.startDate, event.endDate)}`}>{event.title}</SectionTitle></div>
      <section>
        <SectionTitle number="01">Посещаемость</SectionTitle>
        {day ? <>
          <Strip as="nav" aria-label="День сбора" className="mb-5">{days.map((d, i) => <Link key={i} href={`?day=${isoDay(d)}`} scroll={false} aria-current={d === day ? "page" : undefined} className="flex min-h-12 shrink-0 flex-col items-center justify-center border-2 border-line px-3 leading-tight aria-[current]:border-blue aria-[current]:bg-blue aria-[current]:text-white"><span className="font-bold">День {i + 1}</span><span className="text-[0.8125rem]">{formatDayMonth(d)}</span></Link>)}</Strip>
          <AttendanceList key={isoDay(day)} date={isoDay(day)} rows={event.bookings.map((b) => ({ bookingId: b.id, athleteId: b.athlete.id, name: fullName(b.athlete), note: [b.athlete.athleteProfile?.ageGroup, b.athlete.athleteProfile?.weightCategory && `${b.athlete.athleteProfile.weightCategory.label} кг`].filter(Boolean).join(", "), present: b.attendance.find((a) => a.date.getTime() === day.getTime())?.present ?? null }))} />
        </> : <><p className="mb-4 text-muted">Отметки откроются в день старта. Уже записаны:</p><ul>{event.bookings.map((b) => <li key={b.id} className="border-t border-line"><Link href={`/coach/athlete/${b.athlete.id}`} className="flex min-h-12 items-center font-semibold hover:text-accent">{fullName(b.athlete)}</Link></li>)}</ul></>}
      </section>
      <section className="grid gap-8 lg:grid-cols-2">
        <div><SectionTitle number="02">Объявления</SectionTitle><ActionForm action={announceAction.bind(null, id)} success="Объявление опубликовано" resetOnSuccess label="Новое объявление"><FormTextarea name="body" label="Текст для участников" rows={3} /><SubmitButton>Опубликовать</SubmitButton></ActionForm></div>
        <Announcements items={event.announcements} />
      </section>
      {leaders && <section><SectionTitle number="03">Лидеры сбора</SectionTitle><Leaderboard rows={leaders} /></section>}
    </div>
  );
}
