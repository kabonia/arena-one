import "server-only";
import { z } from "zod";
import type { SummaryKind } from "@/lib/agent/provider/provider";
import { LocalProvider } from "@/lib/agent/provider/local";
import { getProvider } from "@/lib/agent/provider/select";
import { runStep } from "@/lib/agent/step";
import { addDays } from "@/lib/dates";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { EVENT_TYPE_LABELS } from "@/lib/events/schema";
import { count, formatDate, formatMoney, formatNumber } from "@/lib/format";
import { log } from "@/lib/log";
import { METRICS } from "@/lib/judo/metrics";
import { getMetricSeries } from "@/lib/athletes/queries";

const numbers = (s: string) => new Set((s.replace(/(\d)[\s\u00A0](?=\d{3}\b)/g, "$1").match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(",", ".")));
/** Число, которого нет в фактах, модель придумала: такой текст не показываем. */
export const inventsNumbers = (text: string, facts: string[]) => { const known = numbers(facts.join(" ")); return [...numbers(text)].some((n) => !known.has(n)); };

async function write(kind: SummaryKind, facts: string[]): Promise<{ text: string; model: string }> {
  const run = await db.agentRun.create({ data: { purpose: kind, state: "RUNNING", model: getEnv().AI_MODEL } });
  const record = async (e: { step: string; payload?: unknown; error?: string; durationMs: number }) => { await db.agentEvent.create({ data: { runId: run.id, step: e.step, error: e.error, durationMs: e.durationMs } }); };
  try {
    const { text, usage } = await runStep("summarize", (signal) => getProvider().summarize({ kind, facts }, signal), record, () => ({}), { retries: 1 });
    const invented = inventsNumbers(text, facts);
    await db.agentRun.update({ where: { id: run.id }, data: { state: invented ? "FAILED" : "SUCCEEDED", finishedAt: new Date(), model: usage.model, tokensIn: usage.tokensIn, tokensOut: usage.tokensOut, costUsd: usage.costUsd, reasons: invented ? ["В тексте числа, которых нет в фактах: показана сухая сводка"] : [] } });
    if (!invented) return { text, model: usage.model };
  } catch (error) {
    log.warn("summary.failed", { error });
    await db.agentRun.update({ where: { id: run.id }, data: { state: "FAILED", finishedAt: new Date() } });
  }
  // Модель недоступна или нафантазировала: те же факты без неё
  const local = new LocalProvider();
  return { text: (await local.summarize({ facts })).text, model: local.model };
}

/** Сводка для тренера: только факты за период, без советов. */
export async function athleteSummary(athleteId: string, days: number) {
  const since = addDays(new Date(), -days);
  const [series, attendance, achievements] = await Promise.all([
    getMetricSeries(athleteId, days),
    db.attendance.findMany({ where: { booking: { athleteId }, date: { gte: since } } }),
    db.userAchievement.count({ where: { userId: athleteId, unlockedAt: { gte: since } } }),
  ]);
  const facts = [`Период: с ${formatDate(since)} по ${formatDate(new Date())}.`];
  if (attendance.length) facts.push(`Посещаемость: ${attendance.filter((a) => a.present).length} из ${count(attendance.length, ["дня", "дней", "дней"])}.`);
  for (const { type, label, unit, points } of series) {
    if (type === "IPPON" || type === "WAZAARI" || type === "SHIDO" || type === "RANDORI_ROUNDS") facts.push(`${label}: всего ${formatNumber(points.reduce((s, p) => s + p.value, 0))} ${unit}`.replace(/\.?$/, "."));
    else if (points.length > 1) facts.push(`${label}: было ${formatNumber(points[0]!.value)}, стало ${formatNumber(points.at(-1)!.value)} ${METRICS[type].unit}`.replace(/\.?$/, "."));
  }
  if (achievements) facts.push(`Новых ачивок: ${achievements}.`);
  return facts.length === 1 ? { text: "За этот период записей нет.", model: "" } : write("ATHLETE_SUMMARY", facts);
}

export const briefSchema = z.object({ type: z.enum(["CAMP", "TOURNAMENT", "SEMINAR", "CERTIFICATION"]), city: z.string({ error: "Сначала укажите город" }).trim().min(1, "Сначала укажите город").max(60), startDate: z.iso.date("Сначала укажите дату старта"), endDate: z.iso.date("Сначала укажите дату окончания"), price: z.coerce.number().int().min(0), level: z.string().trim().max(60).optional(), brief: z.string().trim().max(500).optional() });
/** Черновик описания. Публикует всегда человек: функция ничего не сохраняет. */
export async function eventDraft(b: z.output<typeof briefSchema>) {
  const facts = [`${EVENT_TYPE_LABELS[b.type]} по дзюдо, ${b.city}.`, `Даты: ${formatDate(new Date(b.startDate))} – ${formatDate(new Date(b.endDate))}.`, `Стоимость: ${formatMoney(b.price)}.`, ...(b.level ? [`Уровень: ${b.level}.`] : []), ...(b.brief ? [b.brief.replace(/\.?$/, ".")] : [])];
  return write("EVENT_DRAFT", facts);
}
export const summaryPeriods = [7, 30, 90] as const;
export const periodSchema = z.object({ days: z.coerce.number().refine((n) => (summaryPeriods as readonly number[]).includes(n)).catch(30) });
