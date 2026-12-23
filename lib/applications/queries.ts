import "server-only";
import type { ApplicationStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { normalize } from "@/lib/agent/normalize";
import { EXTRACTED_FIELDS, type Extraction, type Normalized } from "@/lib/agent/types";
import { db } from "@/lib/db";
import { pageField, pagesOf, searchField, skipTake } from "@/lib/paging";

export const applicationExists = async (id: string) => (await db.application.count({ where: { id } })) > 0;

/** Для внешнего вызова: без персональных данных. */
export const listForAgent = (status: ApplicationStatus, limit: number) =>
  db.application.findMany({ where: { status }, select: { id: true, eventId: true, status: true, createdAt: true }, orderBy: { createdAt: "asc" }, take: limit });

export const reviewFilterSchema = z.object({
  tab: z.enum(["review", "waitlist", "done", "all"]).catch("review"),
  q: searchField,
  sort: z.enum(["old", "new"]).catch("old"),
  page: pageField,
});
const OPEN: ApplicationStatus[] = ["NEEDS_REVIEW", "NEW", "PROCESSING"];
const TAB: Record<string, ApplicationStatus[] | undefined> = { review: OPEN, waitlist: ["AUTO_WAITLIST", "WAITLIST"], done: ["AUTO_CONFIRMED", "CONFIRMED", "REJECTED"], all: undefined };

export async function listApplications(f: z.output<typeof reviewFilterSchema>) {
  const where: Prisma.ApplicationWhereInput = {
    ...(TAB[f.tab] ? { status: { in: TAB[f.tab] } } : {}),
    ...(f.q ? { OR: [{ id: f.q }, { formPayload: { path: ["lastName"], string_contains: f.q } }, { event: { title: { contains: f.q, mode: "insensitive" } } }] } : {}),
  };
  const [rows, total, waiting] = await Promise.all([
    db.application.findMany({ where, include: { event: { select: { title: true, startDate: true } } }, orderBy: { createdAt: f.sort === "old" ? "asc" : "desc" }, ...skipTake(f.page) }),
    db.application.count({ where }),
    db.application.count({ where: { status: { in: OPEN } } }),
  ]);
  return {
    items: rows.map((r) => { const p = r.formPayload as Record<string, string>; return { id: r.id, status: r.status, createdAt: r.createdAt, event: r.event.title, name: `${p.lastName ?? ""} ${p.firstName ?? ""}`.trim(), reasons: r.statusReasons }; }),
    total, waiting, pages: pagesOf(total),
  };
}

export type ReviewField = { key: keyof Normalized; label: string; human: string | number | null; agent: string | number | null; confidence: number | null; low: boolean; differs: boolean };
const FIELDS: [keyof Normalized, string][] = [
  ["lastName", "Фамилия"], ["firstName", "Имя"], ["middleName", "Отчество"], ["birthDate", "Дата рождения"], ["gender", "Пол"], ["city", "Город"], ["athleteEmail", "Email спортсмена"],
  ["weightKg", "Вес, кг"], ["weightCategory", "Категория"], ["rank", "Разряд"], ["experienceYears", "Лет в дзюдо"], ["club", "Клуб"], ["emergencyContactName", "Экстренный контакт"], ["emergencyContactPhone", "Телефон контакта"],
];

export async function getReview(id: string, threshold: number) {
  const app = await db.application.findUnique({
    where: { id },
    include: { event: { include: { _count: { select: { bookings: { where: { status: { in: ["CONFIRMED", "COMPLETED"] } } } } } } }, runs: { orderBy: { startedAt: "desc" }, take: 1, include: { events: { orderBy: { createdAt: "asc" } } } } },
  });
  if (!app) return null;
  const raw = app.formPayload as Record<string, unknown>;
  const n = { ...normalize(raw, app.event.startDate), ...((app.reviewed as Partial<Normalized> | null) ?? {}) };
  const extraction = app.extracted as Partial<Extraction> | null;
  const fields: ReviewField[] = FIELDS.map(([key, label]) => {
    const got = extraction?.[key as keyof Extraction];
    const human = (n[key] as string | number | null) ?? null;
    const agent = got && !got.missing ? (got.value as string | number) : null;
    return { key, label, human, agent, confidence: got && !got.missing ? got.confidence : null, low: !!got && (got.missing ? human === null : got.confidence < threshold), differs: agent !== null && String(agent) !== String(human ?? "") };
  });
  const history = await db.auditLog.findMany({ where: { entity: "Application", entityId: id }, include: { actor: { select: { firstName: true, lastName: true } } }, orderBy: { createdAt: "desc" }, take: 20 });
  return { app, normalized: n, fields, history, free: app.event.capacity - app.event._count.bookings, run: app.runs[0] ?? null };
}

const median = (list: number[]) => { const s = [...list].sort((a, b) => a - b); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2) : null; };

export async function agentDashboard(days: number) {
  const since = new Date(Date.now() - days * 86_400_000);
  const [apps, runs] = await Promise.all([
    db.application.findMany({ where: { createdAt: { gte: since } }, select: { status: true, createdAt: true, decidedAt: true, extracted: true, reviewed: true, formPayload: true, event: { select: { startDate: true } }, runs: { select: { decision: true }, orderBy: { startedAt: "desc" }, take: 1 } } }),
    db.agentRun.findMany({ where: { startedAt: { gte: since }, purpose: "APPLICATION" }, select: { costUsd: true, tokensIn: true, tokensOut: true, startedAt: true, finishedAt: true, decision: true, state: true, applicationId: true } }),
  ]);
  const handled = apps.filter((a) => a.runs[0]?.decision);
  const auto = handled.filter((a) => a.runs[0]!.decision !== "NEEDS_REVIEW");
  let right = 0;
  let seen = 0;
  for (const a of apps) {
    const extraction = a.extracted as Partial<Extraction> | null;
    if (!extraction) continue;
    // Эталон: правка админа, а если её не было, то поле формы
    const truth = { ...normalize(a.formPayload as Record<string, unknown>, a.event.startDate), ...((a.reviewed as Partial<Normalized> | null) ?? {}) };
    for (const f of EXTRACTED_FIELDS) {
      const got = extraction[f];
      if (!got || got.missing || truth[f] === null) continue;
      seen++;
      if (String(got.value).toLowerCase() === String(truth[f]).toLowerCase()) right++;
    }
  }
  const cost = runs.reduce((s, r) => s + Number(r.costUsd), 0);
  const byDecision = { AUTO_CONFIRM: 0, AUTO_WAITLIST: 0, AUTO_REJECT: 0, NEEDS_REVIEW: 0 };
  for (const r of runs) if (r.decision) byDecision[r.decision]++;
  const processed = new Set(runs.map((r) => r.applicationId)).size;
  return {
    total: apps.length, waiting: apps.filter((a) => a.status === "NEEDS_REVIEW").length,
    autoShare: handled.length ? auto.length / handled.length : null, accuracy: seen ? right / seen : null,
    medianMs: median(apps.filter((a) => a.decidedAt).map((a) => a.decidedAt!.getTime() - a.createdAt.getTime())), latencyMs: median(runs.filter((r) => r.finishedAt).map((r) => r.finishedAt!.getTime() - r.startedAt.getTime())),
    costPerApplication: processed ? cost / processed : 0, tokens: runs.reduce((s, r) => s + r.tokensIn + r.tokensOut, 0), failed: runs.filter((r) => r.state === "FAILED").length, byDecision,
  };
}

export const recentRuns = () =>
  db.agentRun.findMany({ orderBy: { startedAt: "desc" }, take: 10, select: { id: true, applicationId: true, purpose: true, state: true, model: true, decision: true, confidence: true, costUsd: true, startedAt: true, finishedAt: true } });
