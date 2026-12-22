import { TECHNIQUE_LEVELS } from "@/lib/judo/techniques";

export function Techniques({ items }: { items: { id: string; name: string; group: string; level: number }[] }) {
  const rated = items.filter((t) => t.level > 0);
  if (!rated.length) return <p className="text-muted">Тренер ещё не отмечал технику.</p>;
  return (
    <div className="grid gap-8 md:grid-cols-2">
      {[...new Set(rated.map((t) => t.group))].map((group) => (
        <div key={group}><h3 className="mb-2 text-xl font-bold">{group}</h3><ul>{rated.filter((t) => t.group === group).sort((a, b) => b.level - a.level).map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-4 border-t border-line py-2.5"><span><span className="font-semibold">{t.name}</span><span className="block text-[0.9375rem] text-muted">{TECHNIQUE_LEVELS[t.level]}</span></span>
            <span className="flex gap-1" role="img" aria-label={`Уровень ${t.level} из 5`}>{[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= t.level ? "h-5 w-2.5 -skew-x-12 bg-blue" : "h-5 w-2.5 -skew-x-12 bg-disabled"} />)}</span></li>
        ))}</ul></div>
      ))}
    </div>
  );
}
