import type { Metadata } from "next";
import { Accent, SectionTitle } from "@/components/brand/section-title";
import { MetricsPanel } from "@/components/cabinet/metrics-panel";
import { Techniques } from "@/components/cabinet/techniques";
import { Stat } from "@/components/ui/stat";
import { getAthleteHeader, getMetricSeries, getTechniques, getXpLog } from "@/lib/athletes/queries";
import { requirePage } from "@/lib/auth/guards";
import { formatDate, formatNumber } from "@/lib/format";
import { XP_LABELS } from "@/lib/gamification/config";
import { RANK_LABELS } from "@/lib/judo/ranks";

export const metadata: Metadata = { title: "Прогресс" };

export default async function ProgressPage() {
  const actor = await requirePage("/cabinet/progress", "ATHLETE");
  const [me, series, techniques, xp] = await Promise.all([getAthleteHeader(actor.id), getMetricSeries(actor.id), getTechniques(actor.id), getXpLog(actor.id)]);
  return (
    <div className="space-y-14">
      <SectionTitle as="h1">Твой <Accent>прогресс</Accent></SectionTitle>
      <dl className="grid grid-cols-2 gap-6 md:grid-cols-4"><Stat value={me?.weightKg ? `${formatNumber(me.weightKg)} кг` : "–"} label="вес на последнем взвешивании" /><Stat value={me?.category ? `${me.category} кг` : "–"} label="категория" /><Stat value={me ? RANK_LABELS[me.rank] : "–"} label="разряд" /><Stat value={me?.bestStreak ?? 0} label="лучшая серия, дней" /></dl>
      <section><SectionTitle number="01">Метрики</SectionTitle><MetricsPanel series={series} /></section>
      <section><SectionTitle number="02">Техника</SectionTitle><Techniques items={techniques} /></section>
      <section><SectionTitle number="03">За что <Accent>XP</Accent></SectionTitle>{xp.length ? <ul>{xp.map((t) => <li key={t.id} className="flex items-center justify-between gap-4 border-t border-line py-3"><span><span className="font-semibold">{XP_LABELS[t.reason]}</span><span className="block text-[0.9375rem] text-muted">{formatDate(t.createdAt)}</span></span><span className="text-xl font-extrabold tabular-nums">{t.amount > 0 ? "+" : "−"}{Math.abs(t.amount)}</span></li>)}</ul> : <p className="text-muted">Приди на первую тренировку, и XP пойдёт.</p>}</section>
    </div>
  );
}
