"use client";

import { useState, useTransition } from "react";
import { summaryAction } from "@/app/(app)/coach/actions";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function SummaryPanel({ athleteId }: { athleteId: string }) {
  const [days, setDays] = useState(30);
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast();
  const load = () => start(async () => {
    const result = await summaryAction(athleteId, days).catch(() => null);
    if (result?.ok) setText(result.data.text);
    else toast({ tone: "error", text: result?.error.message ?? "Сводка не собралась: нет связи", retry: load });
  });
  return (
    <div className="space-y-4">
      <p className="text-muted">Только факты из записей, без советов.</p>
      <div className="flex items-end gap-3">
        <div className="flex-1"><label htmlFor="period" className="mb-1.5 block font-semibold">Период</label><select id="period" value={days} onChange={(e) => setDays(Number(e.target.value))} className="min-h-12 w-full border border-field bg-card px-3"><option value={7}>7 дней</option><option value={30}>30 дней</option><option value={90}>90 дней</option></select></div>
        <Button variant="outline" onClick={load} loading={pending}>Собрать сводку</Button>
      </div>
      <p aria-live="polite" className={text ? "border-l-4 border-blue bg-surface p-4 leading-relaxed" : "sr-only"}>{text}</p>
    </div>
  );
}
