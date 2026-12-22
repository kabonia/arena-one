import type { Metadata } from "next";
import Link from "next/link";
import { SectionTitle } from "@/components/brand/section-title";
import { AchievementGrid } from "@/components/cabinet/achievement-grid";
import { ApplicationList } from "@/components/cabinet/application-list";
import { AttendanceStrip } from "@/components/cabinet/attendance-strip";
import { Leaderboard } from "@/components/cabinet/leaderboard";
import { MetricsPanel } from "@/components/cabinet/metrics-panel";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Stat } from "@/components/ui/stat";
import { getAchievements, getApplicationsFor, getAthleteHeader, getBookings, getChildren, getLeaderboard, getMetricSeries } from "@/lib/athletes/queries";
import { canAccessAthlete, requirePage } from "@/lib/auth/guards";
import { formatDateRange, formatNumber, fullName } from "@/lib/format";
import { RANK_LABELS } from "@/lib/judo/ranks";

export const metadata: Metadata = { title: "Кабинет родителя" };

export default async function ParentPage({ searchParams }: { searchParams: Promise<{ child?: string }> }) {
  const actor = await requirePage("/parent", "PARENT");
  const [{ child: wanted }, links] = await Promise.all([searchParams, getChildren(actor.id)]);
  const child = links.find((l) => l.athleteId === wanted) ?? links[0];
  if (!child || !(await canAccessAthlete(actor, child.athleteId, "athlete", "read"))) return <><h1 className="sr-only">Кабинет родителя</h1><EmptyState title="Нет привязанного спортсмена" text="Попросите ребёнка отправить приглашение из своего профиля или подайте заявку на сбор." action={<Button asChild><Link href="/events">Открыть календарь</Link></Button>} /></>;
  const id = child.athleteId;
  const [me, bookings, applications, series, achievements] = await Promise.all([getAthleteHeader(id), getBookings(id), getApplicationsFor(id), getMetricSeries(id), getAchievements(id)]);
  if (!me) return null;
  const shown = bookings.find((b) => b.phase === "live") ?? bookings.filter((b) => b.phase === "past").at(-1);
  const leaders = shown ? await getLeaderboard(shown.eventId) : null;
  const present = shown?.attendance.filter((a) => a.present).length ?? 0;
  return (
    <div className="space-y-12">
      <div>
        <h1 className="display text-5xl">{fullName(me)}</h1>
        <p className="mt-2 text-muted">{[me.club, me.coach && `тренер ${me.coach}`].filter(Boolean).join(", ")}</p>
        {links.length > 1 && <nav aria-label="Выбор ребёнка" className="mt-4 flex flex-wrap gap-2">{links.map((l) => <Link key={l.id} href={`/parent?child=${l.athleteId}`} aria-current={l.athleteId === id ? "page" : undefined} className="flex min-h-11 items-center border-2 border-line px-4 font-semibold aria-[current]:border-blue">{l.athlete.firstName}</Link>)}</nav>}
      </div>
      <dl className="grid grid-cols-2 gap-6 md:grid-cols-4"><Stat value={shown ? `${present}/${shown.attendance.length}` : "–"} label="дней посещено" /><Stat value={me.weightKg ? `${formatNumber(me.weightKg)} кг` : "–"} label={me.category ? `вес, категория ${me.category}` : "вес"} /><Stat value={RANK_LABELS[me.rank]} label="разряд" /><Stat value={me.level} label="уровень" /></dl>
      <section><SectionTitle number="01" action={<Button asChild size="sm"><Link href="/events">Подать заявку</Link></Button>}>Заявки</SectionTitle>{applications.length ? <ApplicationList items={applications} /> : <p className="text-muted">Заявок нет.</p>}</section>
      {shown && <section><SectionTitle number="02" lead={`${shown.event.title}, ${formatDateRange(shown.event.startDate, shown.event.endDate)}`}>Посещаемость</SectionTitle><AttendanceStrip start={shown.event.startDate} length={shown.length} marks={shown.attendance} /></section>}
      <section><SectionTitle number="03">Метрики</SectionTitle><MetricsPanel series={series} /></section>
      <section><SectionTitle number="04">Достижения</SectionTitle><AchievementGrid items={achievements.filter((a) => a.unlockedAt)} /></section>
      {leaders && <section><SectionTitle number="05">Таблица сбора</SectionTitle><Leaderboard rows={leaders} /></section>}
    </div>
  );
}
