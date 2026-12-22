"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import type { Series } from "@/lib/athletes/queries";
import { formatDate, formatDayMonth, formatNumber } from "@/lib/format";

function Tip({ active, payload, unit }: Partial<TooltipContentProps<number, string>> & { unit: string }) {
  const point = payload?.[0]?.payload as { t: number; value: number } | undefined;
  if (!active || !point) return null;
  return <div className="border border-line bg-card px-3 py-2 text-fg shadow-lg"><p className="text-xl font-extrabold">{formatNumber(point.value)} {unit}</p><p className="text-[0.9375rem] text-muted">{formatDate(new Date(point.t))}</p></div>;
}

/** Один показатель, одна линия, одна ось. Значения продублированы таблицей рядом. */
export default function MetricChart({ series }: { series: Series }) {
  const data = series.points.map((p) => ({ t: new Date(p.at).getTime(), value: p.value }));
  const axis = { stroke: "var(--line)", tick: { fill: "var(--muted)", fontSize: 14 }, tickLine: false } as const;
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: -12 }} accessibilityLayer>
        <CartesianGrid stroke="var(--line)" vertical={false} />
        <XAxis dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={(t: number) => formatDayMonth(new Date(t))} minTickGap={40} {...axis} />
        <YAxis domain={["auto", "auto"]} width={56} tickFormatter={(v: number) => formatNumber(v)} {...axis} axisLine={false} />
        <Tooltip content={<Tip unit={series.unit} />} cursor={{ stroke: "var(--muted)", strokeWidth: 1 }} />
        <Line type="linear" dataKey="value" stroke="var(--accent-text)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" dot={false} activeDot={{ r: 6, stroke: "var(--bg)", strokeWidth: 2 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
