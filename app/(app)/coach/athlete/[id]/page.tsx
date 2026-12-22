import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { addNoteAction, awardAction, correctMetricAction } from "@/app/(app)/coach/actions";
import { SectionTitle } from "@/components/brand/section-title";
import { AttendanceStrip } from "@/components/cabinet/attendance-strip";
import { MetricsPanel } from "@/components/cabinet/metrics-panel";
import { MetricsForm } from "@/components/coach/metrics-form";
import { SummaryPanel } from "@/components/coach/summary-panel";
import { TechniqueEditor } from "@/components/coach/technique-editor";
import { ActionForm, FormInput, FormSelect, FormTextarea, SubmitButton } from "@/components/forms/action-form";
import { Stat } from "@/components/ui/stat";
import { getAthleteHeader, getBookings, getMetricSeries, getTechniques } from "@/lib/athletes/queries";
import { canAccessAthlete, requirePage } from "@/lib/auth/guards";
import { listNotes, manualAchievements, recentMetrics } from "@/lib/coach/service";
import { formatDate, formatDateTime, formatNumber, formatPhone, fullName } from "@/lib/format";
import { METRICS } from "@/lib/judo/metrics";
import { RANK_LABELS } from "@/lib/judo/ranks";

export const metadata: Metadata = { title: "Спортсмен" };

export default async function CoachAthletePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requirePage(`/coach/athlete/${id}`, "COACH", "ADMIN");
  if (!(await canAccessAthlete(actor, id, "athlete", "read"))) redirect("/no-access");
  const [me, bookings, series, techniques, recent, notes, awards] = await Promise.all([getAthleteHeader(id), getBookings(id), getMetricSeries(id), getTechniques(id), recentMetrics(id), listNotes(id), manualAchievements(id)]);
  if (!me) notFound();
  const camp = bookings.find((b) => b.phase === "live") ?? bookings.filter((b) => b.phase === "past").at(-1);
  return (
    <div className="space-y-14">
      <div>
        <h1 className="display text-5xl md:text-7xl">{fullName(me)}</h1>
        <p className="mt-2 text-muted">{[me.ageGroup, me.birthDate && formatDate(me.birthDate), me.club].filter(Boolean).join(", ")}</p>
        {me.emergency && <p className="mt-1">Экстренно: {me.emergency.name}{me.emergency.phone && <>, <a href={`tel:${me.emergency.phone}`} className="font-semibold text-accent underline underline-offset-4">{formatPhone(me.emergency.phone)}</a></>}</p>}
      </div>
      <dl className="grid grid-cols-2 gap-6 md:grid-cols-4"><Stat value={me.weightKg ? `${formatNumber(me.weightKg)} кг` : "–"} label="вес" /><Stat value={me.category ? `${me.category} кг` : "–"} label="категория" /><Stat value={RANK_LABELS[me.rank]} label="разряд" /><Stat value={me.level} label={`уровень, ${me.xp} XP`} /></dl>
      <section><SectionTitle number="01">Внести метрики</SectionTitle><MetricsForm athleteId={id} /></section>
      <section>
        <SectionTitle number="02">Динамика</SectionTitle><MetricsPanel series={series} />
        {recent.length > 0 && (
          <details className="mt-6 border-y border-line"><summary className="flex min-h-14 items-center font-bold">Последние записи и исправления</summary>
            <ul className="pb-4">{recent.map((m) => (
              <li key={m.id} className="border-t border-line py-3"><p><span className="font-semibold">{METRICS[m.type].label}: {formatNumber(Number(m.value))} {m.unit}</span><span className="block text-[0.9375rem] text-muted">{formatDateTime(m.recordedAt)}, {m.author.firstName} {m.author.lastName}{m.correctsId && ", исправлено"}</span></p>
                <ActionForm action={correctMetricAction.bind(null, id)} success="Исправлено. Старая запись осталась в истории" label={`Исправить: ${METRICS[m.type].label}`} className="mt-2 flex items-end gap-2">
                  <input type="hidden" name="metricId" value={m.id} /><FormInput name="value" id={`fix-${m.id}`} label="Верное значение" type="number" step="0.1" inputMode="decimal" className="w-40" /><SubmitButton size="sm" variant="outline" className="min-h-12">Исправить</SubmitButton>
                </ActionForm></li>
            ))}</ul>
          </details>
        )}
      </section>
      {camp && <section><SectionTitle number="03" lead={camp.event.title}>Посещаемость</SectionTitle><AttendanceStrip start={camp.event.startDate} length={camp.length} marks={camp.attendance} /></section>}
      <section><SectionTitle number="04">Техника</SectionTitle><TechniqueEditor athleteId={id} items={techniques} /></section>
      <div className="grid gap-14 lg:grid-cols-2">
        <section><SectionTitle number="05">Ачивка</SectionTitle>{awards.length ? <ActionForm action={awardAction.bind(null, id)} success="Ачивка выдана" resetOnSuccess label="Выдача ачивки"><FormSelect name="achievementId" label="За что награждаем" placeholder="Выберите" options={awards.map((a) => ({ value: a.id, label: `${a.title}: ${a.description.toLowerCase()}` }))} /><SubmitButton>Выдать ачивку</SubmitButton></ActionForm> : <p className="text-muted">Все ачивки, которые выдаёт тренер, уже есть.</p>}</section>
        <section><SectionTitle number="06">Сводка агента</SectionTitle><SummaryPanel athleteId={id} /></section>
      </div>
      <section><SectionTitle number="07" lead="Видят только тренеры и администратор.">Заметки</SectionTitle>
        <div className="grid gap-8 lg:grid-cols-2"><ActionForm action={addNoteAction.bind(null, id)} success="Заметка сохранена" resetOnSuccess label="Новая заметка"><FormTextarea name="body" label="Новая заметка" rows={3} /><SubmitButton variant="outline">Сохранить заметку</SubmitButton></ActionForm>
          {notes.length > 0 && <ul>{notes.map((n) => <li key={n.id} className="border-t border-line py-3"><p className="whitespace-pre-line">{n.body}</p><p className="mt-1 text-[0.9375rem] text-muted">{n.author.firstName} {n.author.lastName}, {formatDateTime(n.createdAt)}</p></li>)}</ul>}</div>
      </section>
    </div>
  );
}
