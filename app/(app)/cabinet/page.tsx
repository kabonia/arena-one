import type { Metadata } from "next";
import Link from "next/link";
import { AvatarView } from "@/components/avatar/avatar-view";
import { Accent, SectionTitle } from "@/components/brand/section-title";
import { Announcements } from "@/components/cabinet/announcements";
import { AttendanceStrip } from "@/components/cabinet/attendance-strip";
import { ApplicationList } from "@/components/cabinet/application-list";
import { Program } from "@/components/events/program";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { Status } from "@/components/ui/status";
import { getApplicationsFor, getAthleteHeader, getAvatar, getBookings } from "@/lib/athletes/queries";
import { requirePage } from "@/lib/auth/guards";
import { count, formatDateRange, plural } from "@/lib/format";

export const metadata: Metadata = { title: "Мой сбор" };

export default async function CabinetPage() {
  const actor = await requirePage("/cabinet", "ATHLETE");
  const [me, bookings, avatar, applications] = await Promise.all([getAthleteHeader(actor.id), getBookings(actor.id), getAvatar(actor.id), getApplicationsFor(actor.id)]);
  if (!me) return null;
  const current = bookings.find((b) => b.phase === "live") ?? bookings.find((b) => b.phase === "next");
  const next = bookings.find((b) => b.phase === "next" && b !== current);
  return (
    <div className="space-y-14">
      <section className="grid grid-cols-[1fr_7.5rem] items-end gap-5 md:grid-cols-[1fr_14rem]">
        <div>
          <h1 className="display text-5xl md:text-7xl">{me.firstName}, <Accent>в бой</Accent></h1>
          <p className="mt-4 text-lg font-bold">Уровень {me.level}</p>
          <div className="mt-2"><Progress value={me.current} max={me.needed || 1} label={`До уровня ${me.level + 1}`} /></div>
          <p className="mt-2 text-muted">{me.isMax ? "Максимальный уровень" : `Ещё ${me.left} XP до ${me.level + 1} уровня`}{me.streak > 0 && `. Серия: ${count(me.streak, ["день", "дня", "дней"])}`}</p>
        </div>
        <Link href="/cabinet/avatar" aria-label="Открыть редактор аватара"><AvatarView avatar={avatar} sizes="(min-width: 768px) 14rem, 7.5rem" className="cut" /></Link>
      </section>

      {current ? (
        <section>
          <SectionTitle number="01">{current.phase === "live" ? <>День <Accent>{current.day}</Accent> из {current.length}</> : <>{plural(current.daysLeft, ["Остался", "Осталось", "Осталось"])} <Accent>{count(current.daysLeft, ["день", "дня", "дней"])}</Accent></>}</SectionTitle>
          <div className="mb-8 space-y-3"><p className="text-xl font-bold">{current.event.title}</p><p className="text-muted">{current.event.city}, {formatDateRange(current.event.startDate, current.event.endDate)}</p>{current.status === "WAITLIST" ? <Status tone="warn">Ты в листе ожидания</Status> : <Status tone="ok">Место твоё</Status>}</div>
          {current.phase === "live" && <div className="mb-10"><h3 className="mb-3 text-xl font-bold">Посещаемость</h3><AttendanceStrip start={current.event.startDate} length={current.length} marks={current.attendance} /></div>}
          <div className="grid gap-12 lg:grid-cols-[1fr_24rem]">
            <div><h3 className="mb-3 text-xl font-bold">Программа</h3><Program items={current.event.program} startDate={current.event.startDate} openDay={current.phase === "live" ? current.day : 1} /></div>
            <div><h3 className="mb-3 text-xl font-bold">Объявления тренера</h3><Announcements items={current.event.announcements} /></div>
          </div>
        </section>
      ) : <EmptyState title="Сбор не выбран" text="Запишись, и здесь появятся отсчёт, программа и объявления." action={<Button asChild><Link href="/events">Выбрать сбор</Link></Button>} />}

      {next && <section><SectionTitle number="02">Дальше</SectionTitle><p className="text-xl font-bold">{next.event.title}</p><p className="mt-1 text-muted">{next.event.city}, {formatDateRange(next.event.startDate, next.event.endDate)}, через {count(next.daysLeft, ["день", "дня", "дней"])}</p></section>}
      {applications.length > 0 && <section><h2 className="mb-3 text-xl font-bold">Мои заявки</h2><ApplicationList items={applications} /></section>}
    </div>
  );
}
