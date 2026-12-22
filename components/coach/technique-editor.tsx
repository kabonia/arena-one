"use client";

import { useOptimistic, useTransition } from "react";
import { rateTechniqueAction } from "@/app/(app)/coach/actions";
import { useToast } from "@/components/ui/toast";
import { TECHNIQUE_LEVELS } from "@/lib/judo/techniques";

type Item = { id: string; name: string; group: string; level: number };
export function TechniqueEditor({ athleteId, items }: { athleteId: string; items: Item[] }) {
  const [, start] = useTransition();
  const toast = useToast();
  const [shown, patch] = useOptimistic(items, (state, next: { id: string; level: number }) => state.map((t) => (t.id === next.id ? { ...t, level: next.level } : t)));
  const rate = (id: string, level: number) => start(async () => {
    patch({ id, level });
    const result = await rateTechniqueAction(athleteId, { tagId: id, level }).catch(() => null);
    if (!result?.ok) toast({ tone: "error", text: result?.error.message ?? "Оценка не сохранилась: нет связи", retry: () => rate(id, level) });
  });
  return (
    <div className="grid gap-8 lg:grid-cols-2">{[...new Set(items.map((i) => i.group))].map((group) => (
      <div key={group}><h3 className="mb-2 text-xl font-bold">{group}</h3>{shown.filter((t) => t.group === group).map((t) => (
        <fieldset key={t.id} className="flex flex-col gap-2 border-t border-line py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <legend className="sr-only">{t.name}</legend>
          <span aria-hidden><span className="font-semibold">{t.name}</span><span className="block text-[0.9375rem] text-muted">{t.level ? TECHNIQUE_LEVELS[t.level] : "Без оценки"}</span></span>
          <span className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="grid size-11 place-items-center border-2 border-line font-bold has-checked:border-blue has-checked:bg-blue has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-blue">
              <input type="radio" className="sr-only" name={`tech-${t.id}`} checked={t.level === n} onChange={() => rate(t.id, n)} /><span aria-hidden>{n}</span><span className="sr-only">{n}: {TECHNIQUE_LEVELS[n]}</span>
            </label>
          ))}</span>
        </fieldset>
      ))}</div>
    ))}</div>
  );
}
