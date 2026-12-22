import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SectionTitle } from "@/components/brand/section-title";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/status";
import { requirePage } from "@/lib/auth/guards";
import { formatDateRange, formatMoney, fullName } from "@/lib/format";
import { getPayment } from "@/lib/payments/booking";

export const metadata: Metadata = { title: "Оплата" };

export default async function PayPage({ params }: { params: Promise<{ bookingId: string }> }) {
  const { bookingId } = await params;
  const actor = await requirePage(`/pay/${bookingId}`, "ATHLETE", "PARENT");
  const payment = await getPayment(actor, bookingId);
  if (!payment) notFound();
  const { booking: { event, athlete }, start } = payment;
  return (
    <main id="main" className="shell max-w-xl py-10">
      <SectionTitle as="h1" lead={`${event.title}, ${formatDateRange(event.startDate, event.endDate)}`}>Оплата</SectionTitle>
      <dl className="mb-6 space-y-3"><div className="flex justify-between gap-4 border-t border-line pt-3"><dt className="text-muted">Участник</dt><dd className="font-semibold">{fullName(athlete)}</dd></div><div className="flex justify-between gap-4 border-t border-line pt-3"><dt className="text-muted">Взнос</dt><dd className="text-xl font-extrabold">{formatMoney(event.price)}</dd></div>{event.lodgingPrice !== null && <div className="flex justify-between gap-4 border-t border-line pt-3"><dt className="text-muted">Проживание, платится отелю</dt><dd className="font-semibold">{formatMoney(event.lodgingPrice)}</dd></div>}</dl>
      {start.kind === "redirect" ? <Button asChild size="full"><a href={start.url}>Перейти к оплате</a></Button> : <Notice tone="info" title="Оплата не в приложении">{start.message}</Notice>}
      <Button asChild variant="outline" size="full" className="mt-4"><Link href="/me">Вернуться в кабинет</Link></Button>
    </main>
  );
}
