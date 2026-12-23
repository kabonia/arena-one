"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Strip } from "@/components/ui/strip";
import type { Series } from "@/lib/athletes/queries";
import { formatDate, formatNumber } from "@/lib/format";

const Placeholder = () => <div className="skeleton h-[260px]" />;
const MetricChart = dynamic(() => import("@/components/cabinet/metric-chart"), { ssr: false, loading: Placeholder });

/** Библиотека графиков тяжёлая для телефона, поэтому загружается, только когда график вот-вот покажется. */
function ChartInView({ series }: { series: Series }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !box.current) return;
    const watcher = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) setNear(true); }, { rootMargin: "200px" });
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, [near]);
  return <div ref={box}>{near ? <MetricChart series={series} /> : <Placeholder />}</div>;
}

export function MetricsPanel({ series }: { series: Series[] }) {
  const [type, setType] = useState(series[0]?.type);
  const current = series.find((s) => s.type === type) ?? series[0];
  if (!current) return <p className="text-muted">Пока нет записей. Метрики вносит тренер.</p>;
  const first = current.points[0]!.value;
  const last = current.points.at(-1)!.value;
  const delta = last - first;
  return (
    <div>
      <Strip role="radiogroup" aria-label="Показатель" className="mb-6">
        {series.map((s) => (
          <label key={s.type} className="flex min-h-11 shrink-0 items-center border-2 border-line px-3.5 font-semibold has-checked:border-blue has-checked:bg-blue has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-1 has-focus-visible:outline-blue">
            <input type="radio" name="metric" className="sr-only" checked={s.type === current.type} onChange={() => setType(s.type)} />{s.label}
          </label>
        ))}
      </Strip>
      <p className="flex flex-wrap items-baseline gap-x-3" aria-live="polite"><span className="display text-6xl">{formatNumber(last)}</span><span className="text-lg text-muted">{current.unit}</span>{current.points.length > 1 && <span className="font-semibold">{delta === 0 ? "без изменений" : `${delta > 0 ? "+" : "−"}${formatNumber(Math.abs(delta))} за период`}</span>}</p>
      <div className="mt-4">{current.points.length > 1 ? <ChartInView series={current} /> : <p className="text-muted">График появится со второй записи.</p>}</div>
      <details className="mt-3"><summary className="flex min-h-11 items-center font-semibold text-accent">Показать таблицей</summary>
        <table className="w-full text-left"><caption className="sr-only">{current.label}, {current.unit}</caption><thead><tr className="border-b border-line text-muted"><th className="py-2 font-semibold">Дата</th><th className="py-2 text-right font-semibold">{current.unit}</th></tr></thead>
          <tbody>{[...current.points].reverse().map((p) => <tr key={p.id} className="border-b border-line"><td className="py-2">{formatDate(new Date(p.at))}</td><td className="py-2 text-right font-semibold tabular-nums">{formatNumber(p.value)}</td></tr>)}</tbody></table>
      </details>
    </div>
  );
}
