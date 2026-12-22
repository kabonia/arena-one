"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Accent } from "@/components/brand/section-title";
import { Button } from "@/components/ui/button";

export function DoneScreen({ applicationId, email, title }: { applicationId: string; email: string; title: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  // Форма исчезла вместе с фокусом: переводим его на результат, чтобы экранный диктор его прочитал
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className="mx-auto max-w-2xl">
      <h2 ref={heading} tabIndex={-1} className="display text-6xl outline-none">Заявка <Accent>у нас</Accent></h2>
      <p className="mt-5 text-lg">Проверяем данные для «{title}». Решение придёт на <strong>{email}</strong>, обычно в течение нескольких минут. Если понадобится человек, ответим в рабочее время.</p>
      <p className="mt-3 text-muted">Номер заявки: <span className="font-mono text-fg">{applicationId}</span></p>
      <Button asChild className="mt-8"><Link href="/events">Вернуться в календарь</Link></Button>
    </div>
  );
}
