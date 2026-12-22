import type { Metadata } from "next";
import Link from "next/link";
import { saveSettingsAction } from "@/app/(app)/admin/actions";
import { SectionTitle } from "@/components/brand/section-title";
import { ActionForm, FormCheck, FormInput, SubmitButton } from "@/components/forms/action-form";
import { Stat } from "@/components/ui/stat";
import { Notice, Status } from "@/components/ui/status";
import { getAgentSettings } from "@/lib/agent/settings";
import { agentDashboard, recentRuns } from "@/lib/applications/queries";
import { requirePage } from "@/lib/auth/guards";
import { formatDateTime, formatNumber, formatPercent } from "@/lib/format";

export const metadata: Metadata = { title: "Агент заявок" };
const PERIODS = [7, 30, 90];
const DECISIONS = { AUTO_CONFIRM: "Подтвердил", AUTO_WAITLIST: "В лист ожидания", AUTO_REJECT: "Отклонил", NEEDS_REVIEW: "Передал человеку" } as const;
const STATES = { RUNNING: ["Работает", "info"], SUCCEEDED: ["Готово", "ok"], FAILED: ["Сбой", "error"], DRY_RUN: ["Проба", "warn"] } as const;
const PURPOSES: Record<string, string> = { APPLICATION: "Заявка", ATHLETE_SUMMARY: "Сводка тренеру", EVENT_DRAFT: "Черновик описания" };
const duration = (ms: number | null) => (ms === null ? "–" : ms < 1000 ? `${Math.round(ms)} мс` : ms < 60_000 ? `${formatNumber(ms / 1000)} с` : ms < 3_600_000 ? `${formatNumber(ms / 60_000)} мин` : `${formatNumber(ms / 3_600_000)} ч`);
const usd = (n: number) => new Intl.NumberFormat("ru-RU", { style: "currency", currency: "USD", maximumFractionDigits: 4 }).format(n);

export default async function AgentPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requirePage("/admin/agent", "ADMIN");
  const asked = Number((await searchParams).days);
  const days = PERIODS.includes(asked) ? asked : 30;
  const [d, settings, runs] = await Promise.all([agentDashboard(days), getAgentSettings(), recentRuns()]);
  const decided = Object.values(d.byDecision).reduce((a, b) => a + b, 0);
  return (
    <div className="space-y-14">
      <div>
        <SectionTitle as="h1">Агент</SectionTitle>
        {settings.dryRun && <Notice tone="warn" title="Пробный режим" className="mb-6">Агент разбирает заявки и пишет решение в журнал, но статусы не меняет. Все заявки ждут человека.</Notice>}
        <nav aria-label="Период" className="mb-6 flex gap-2">{PERIODS.map((p) => <Link key={p} href={`/admin/agent?days=${p}`} aria-current={p === days ? "page" : undefined} className="flex min-h-11 items-center border-2 border-line px-3.5 font-semibold aria-[current]:border-blue aria-[current]:bg-blue aria-[current]:text-white">{p} дней</Link>)}</nav>
        <dl className="grid grid-cols-2 gap-x-5 gap-y-8 lg:grid-cols-4">
          <Stat value={d.total} label="заявок" /><Stat value={d.autoShare === null ? "–" : formatPercent(d.autoShare)} label="решил без человека" /><Stat value={d.accuracy === null ? "–" : formatPercent(d.accuracy)} label="полей распознал верно" /><Stat value={d.waiting} label="ждут человека" />
          <Stat value={duration(d.medianMs)} label="от подачи до решения, медиана" /><Stat value={duration(d.latencyMs)} label="работа агента, медиана" /><Stat value={usd(d.costPerApplication)} label="стоит одна заявка" /><Stat value={d.failed} label="сбоев" />
        </dl>
      </div>
      <section className="max-w-3xl"><SectionTitle number="01">Решения</SectionTitle>
        {decided ? <dl>{(Object.keys(DECISIONS) as (keyof typeof DECISIONS)[]).map((k) => <div key={k} className="grid grid-cols-[1fr_auto] gap-x-3 border-t border-line py-3"><dt className="font-semibold">{DECISIONS[k]}</dt><dd className="tabular-nums">{d.byDecision[k]}</dd><div className="col-span-2 mt-2 h-2 bg-disabled" aria-hidden><div className="h-full bg-blue" style={{ width: `${(d.byDecision[k] / decided) * 100}%` }} /></div></div>)}</dl> : <p className="text-muted">За этот период агент не запускался.</p>}
      </section>
      <section className="max-w-xl"><SectionTitle number="02">Настройки</SectionTitle>
        <ActionForm action={saveSettingsAction} success="Настройки сохранены" label="Настройки агента">
          <FormInput name="reviewThreshold" type="number" min={0.5} max={1} step={0.01} inputMode="decimal" label="Порог уверенности" hint="От 0,5 до 1. Ниже порога заявка уходит человеку." defaultValue={settings.reviewThreshold} />
          <FormCheck name="dryRun" label="Пробный режим: решения не применять" defaultChecked={settings.dryRun} />
          {settings.dryRunFromEnv && <p className="text-muted">Пробный режим включён на сервере переменной AGENT_DRY_RUN, отсюда его не выключить.</p>}
          <SubmitButton>Сохранить настройки</SubmitButton>
        </ActionForm>
      </section>
      <section><SectionTitle number="03">Последние запуски</SectionTitle>
        {runs.length ? <ul className="border-b border-line">{runs.map((r) => { const [label, tone] = STATES[r.state]; return <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3"><span>{r.applicationId ? <Link href={`/admin/review/${r.applicationId}`} className="font-semibold hover:text-accent">{r.decision ? DECISIONS[r.decision] : "Заявка"}</Link> : <span className="font-semibold">{PURPOSES[r.purpose] ?? r.purpose}</span>}<span className="block text-muted">{formatDateTime(r.startedAt)}, {r.model}{r.confidence !== null && `, уверенность ${formatPercent(r.confidence)}`}</span></span><Status tone={tone}>{label}</Status></li>; })}</ul> : <p className="text-muted">Запусков ещё не было.</p>}
      </section>
    </div>
  );
}
