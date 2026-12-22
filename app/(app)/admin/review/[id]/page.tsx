import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AuditList } from "@/components/admin/audit-list";
import { ReviewForm } from "@/components/admin/review-form";
import { SectionTitle } from "@/components/brand/section-title";
import { Notice, Status } from "@/components/ui/status";
import { getAgentSettings } from "@/lib/agent/settings";
import { getReview } from "@/lib/applications/queries";
import { APPLICATION_STATUS } from "@/lib/applications/schema";
import { requirePage } from "@/lib/auth/guards";
import { formatDateRange, formatDateTime, formatPhone } from "@/lib/format";
import { categoriesFor } from "@/lib/judo/weight";

export const metadata: Metadata = { title: "Заявка" };
const ROLE = { PARENT: "родитель", COACH: "тренер", SELF: "сам спортсмен" } as const;

export default async function ReviewItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requirePage(`/admin/review/${id}`, "ADMIN");
  const { reviewThreshold } = await getAgentSettings();
  const review = await getReview(id, reviewThreshold);
  if (!review) notFound();
  const { app, normalized: n, fields, history, free, run } = review;
  const status = APPLICATION_STATUS[app.status]!;
  return (
    <div className="space-y-12">
      <div>
        <SectionTitle as="h1" lead={`Подана ${formatDateTime(app.createdAt)}`}>{`${n.lastName} ${n.firstName}`.trim() || "Заявка"}</SectionTitle>
        <div className="space-y-4"><Status tone={status.tone}>{status.label}</Status>{app.statusReasons.length > 0 && <Notice tone={status.tone} title="Почему так">{app.statusReasons.join(". ")}</Notice>}</div>
      </div>
      <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        <div><dt className="text-muted">Мероприятие</dt><dd className="font-semibold"><Link href={`/admin/events/${app.eventId}`} className="hover:text-accent">{app.event.title}</Link>, {formatDateRange(app.event.startDate, app.event.endDate)}</dd></div>
        <div><dt className="text-muted">Свободно мест</dt><dd className="font-semibold">{Math.max(0, free)} из {app.event.capacity}</dd></div>
        <div><dt className="text-muted">Подал</dt><dd className="break-words font-semibold">{n.submitter.lastName} {n.submitter.firstName}, {ROLE[n.submitterRole]}<br />{n.submitter.phone && formatPhone(n.submitter.phone)}<br />{n.submitter.email}</dd></div>
        <div><dt className="text-muted">Комментарий</dt><dd className="whitespace-pre-line break-words font-semibold">{n.comment || "Нет"}</dd></div>
      </dl>
      <section><SectionTitle number="01" lead="Поправьте данные, если нужно. Исправления попадут в кабинет спортсмена и в журнал.">Проверка</SectionTitle><ReviewForm id={id} fields={fields} free={free} categories={n.ageGroup && n.gender ? categoriesFor(n.ageGroup, n.gender).map((c) => c.label) : []} /></section>
      <section><SectionTitle number="02">История</SectionTitle>
        {run && run.events.length > 0 && <details className="mb-4 border-y border-line"><summary className="flex min-h-12 cursor-pointer items-center font-semibold">Шаги агента: {run.events.length}</summary><ol className="pb-3">{run.events.map((e) => <li key={e.id} className="flex justify-between gap-3 py-1"><span>{e.step}{e.error && <span className="block text-error">{e.error}</span>}</span><span className="text-muted">{e.durationMs} мс</span></li>)}</ol></details>}
        <AuditList items={history} />
      </section>
    </div>
  );
}
