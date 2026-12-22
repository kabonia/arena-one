import Link from "next/link";
import { Accent } from "@/components/brand/section-title";
import { Button } from "@/components/ui/button";

export function DoneScreen({ applicationId, email, title }: { applicationId: string; email: string; title: string }) {
  return (
    <div className="mx-auto max-w-2xl" role="status">
      <h2 className="display text-6xl">Заявка <Accent>у нас</Accent></h2>
      <p className="mt-5 text-lg">Проверяем данные для «{title}». Решение придёт на <strong>{email}</strong>, обычно в течение нескольких минут. Если понадобится человек, ответим в рабочее время.</p>
      <p className="mt-3 text-muted">Номер заявки: <span className="font-mono text-fg">{applicationId}</span></p>
      <Button asChild className="mt-8"><Link href="/events">Вернуться в календарь</Link></Button>
    </div>
  );
}
