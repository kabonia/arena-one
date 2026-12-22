import "server-only";
import type { ApplicationStatus, Prisma } from "@prisma/client";
import { act } from "@/lib/agent/act";
import { loadContext } from "@/lib/agent/context";
import { decide } from "@/lib/agent/decide";
import { normalize } from "@/lib/agent/normalize";
import type { AiProvider } from "@/lib/agent/provider/provider";
import { getProvider } from "@/lib/agent/provider/select";
import { redactNames } from "@/lib/agent/redact";
import { getAgentSettings } from "@/lib/agent/settings";
import { runStep, type StepEvent, type StepOptions } from "@/lib/agent/step";
import { NO_USAGE, type Decision, type Extraction, type Normalized } from "@/lib/agent/types";
import { validate } from "@/lib/agent/validate";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { formatDateRange } from "@/lib/format";
import { log } from "@/lib/log";
import { decisionMail } from "@/lib/mail/templates";
import { sendMail } from "@/lib/mail/send";

const json = (v: unknown) => JSON.parse(JSON.stringify(v ?? null)) as Prisma.InputJsonValue;
export const STALE_MS = 10 * 60_000;

type Options = { provider?: AiProvider; dryRun?: boolean; step?: StepOptions };
export type PipelineResult = { state: "done" | "skipped" | "dry-run"; status: ApplicationStatus; decision?: Decision };

/** Заявку берёт ровно один обработчик: статус и прогон появляются вместе, под блокировкой строки. Зависшую в PROCESSING можно подобрать снова. */
const claim = (applicationId: string, model: string) =>
  db.$transaction(async (tx) => {
    const [app] = await tx.$queryRaw<{ status: ApplicationStatus }[]>`SELECT status FROM "Application" WHERE id = ${applicationId} FOR UPDATE`;
    const busy = app?.status === "PROCESSING" && !!(await tx.agentRun.findFirst({ where: { applicationId, startedAt: { gt: new Date(Date.now() - STALE_MS) } } }));
    if (busy || !app || !["NEW", "PROCESSING"].includes(app.status)) return null;
    await tx.application.update({ where: { id: applicationId }, data: { status: "PROCESSING" } });
    return tx.agentRun.create({ data: { applicationId, state: "RUNNING", model } });
  });

async function toReview(applicationId: string, reasons: string[], n: Normalized | null, event: { title: string; startDate: Date; endDate: Date }) {
  const { count } = await db.application.updateMany({ where: { id: applicationId, status: "PROCESSING" }, data: { status: "NEEDS_REVIEW", statusReasons: reasons } });
  if (!count) return;
  await audit(db, { actorRole: "AGENT", action: "application.escalate", entity: "Application", entityId: applicationId, diff: { status: ["PROCESSING", "NEEDS_REVIEW"], reasons } });
  if (n?.submitter.email) await sendMail(decisionMail(n.submitter.email, event.title, formatDateRange(event.startDate, event.endDate), "REVIEW"));
}

export async function processApplication(applicationId: string, options: Options = {}): Promise<PipelineResult> {
  const settings = await getAgentSettings();
  const dryRun = options.dryRun ?? settings.dryRun;
  // Ключа или адреса нет: это сбой шага extract, а не потеря заявки
  let provider: AiProvider | null = options.provider ?? null;
  const run = dryRun ? null : await claim(applicationId, provider?.model ?? getEnv().AI_MODEL);
  if (!dryRun && !run) {
    const { status } = await db.application.findUniqueOrThrow({ where: { id: applicationId }, select: { status: true } });
    log.info("agent.skipped", { applicationId, status });
    return { state: "skipped", status };
  }
  const app = await db.application.findUniqueOrThrow({ where: { id: applicationId }, include: { event: true } });
  const startedAt = Date.now();
  const record = async (e: StepEvent) => {
    log.info("agent.step", { applicationId, step: e.step, durationMs: e.durationMs, error: e.error, dryRun });
    if (run) await db.agentEvent.create({ data: { runId: run.id, step: e.step, durationMs: e.durationMs, error: e.error, payload: e.payload === undefined ? undefined : json(e.payload) } });
  };
  const step = <T>(name: string, fn: (signal: AbortSignal) => Promise<T> | T, summary: (r: T) => unknown) => runStep(name, fn, record, summary, options.step);

  let n: Normalized | null = null;
  let usage = NO_USAGE;
  let extraction: Extraction | null = null;
  try {
    const raw = app.formPayload as Record<string, unknown>;
    n = await step("normalize", () => normalize(raw, app.event.startDate), (r) => ({ ageGroup: r.ageGroup, latinName: !!r.latinName, category: r.weightCategory }));
    const normalized = n;
    const rules = await step("validate", async () => validate(normalized, await loadContext(db, app, normalized)), (r) => ({ issues: r.issues.map((i) => i.code), full: r.full }));

    const rejected = rules.issues.some((i) => i.level === "reject");
    // Отказ по правилу модель не меняет, поэтому и не зовём её
    if (!rejected) {
      const { submitter, lastName, firstName, middleName, emergencyContactName, rankUnsure, weightKg, experienceYears, club, city } = normalized;
      const comment = normalized.comment && redactNames(normalized.comment, [lastName, firstName, middleName, submitter.firstName, submitter.lastName, emergencyContactName]);
      const extracted = await step("extract", (signal) => {
        provider ??= getProvider();
        return provider.extract({ rank: String(raw.rank ?? ""), rankUnsure, weightKg, experienceYears, club, city, comment }, signal);
      }, (r) => ({ fields: Object.fromEntries(Object.entries(r.data).map(([k, f]) => [k, { confidence: f.confidence, missing: f.missing }])) }));
      extraction = extracted.data;
      usage = extracted.usage;
    }
    const gap = { value: null, confidence: 0, missing: true };
    const decision = await step("decide", () => decide(normalized, rules, extraction ?? { rank: gap, weightKg: gap, experienceYears: gap, club: gap, city: gap, needsHuman: gap }, settings.reviewThreshold), (d) => d);

    if (dryRun) {
      log.info("agent.dry_run", { applicationId, decision: decision.decision, confidence: decision.confidence, reasons: decision.reasons, latencyMs: Date.now() - startedAt });
      return { state: "dry-run", status: app.status, decision };
    }
    if (extraction) await db.application.update({ where: { id: applicationId }, data: { extracted: json(extraction) } });

    let status: ApplicationStatus = "NEEDS_REVIEW";
    if (decision.decision === "NEEDS_REVIEW") await step("escalate", () => toReview(applicationId, decision.reasons, normalized, app.event), () => ({}));
    else {
      // Распознанный из комментария разряд попадает в профиль только при достаточной уверенности
      const final = { ...normalized, rank: normalized.rank ?? extraction?.rank.value ?? null };
      const outcome = { AUTO_CONFIRM: "CONFIRM", AUTO_WAITLIST: "WAITLIST", AUTO_REJECT: "REJECT" } as const;
      ({ status } = await step("act", () => act({ applicationId, outcome: outcome[decision.decision as keyof typeof outcome], normalized: final, reasons: decision.reasons, by: { actorId: null, role: "AGENT" } }), (r) => r));
    }
    await db.agentRun.update({ where: { id: run!.id }, data: { state: "SUCCEEDED", finishedAt: new Date(), decision: decision.decision, confidence: decision.confidence, reasons: decision.reasons, model: usage.model === "none" ? run!.model : usage.model, tokensIn: usage.tokensIn, tokensOut: usage.tokensOut, costUsd: usage.costUsd } });
    return { state: "done", status, decision };
  } catch (error) {
    log.error("agent.failed", { applicationId, error });
    if (!run) throw error;
    const reasons = ["Агент не смог обработать заявку, нужно решение человека"];
    await toReview(applicationId, reasons, n, app.event);
    await db.agentRun.update({ where: { id: run.id }, data: { state: "FAILED", finishedAt: new Date(), decision: "NEEDS_REVIEW", reasons, tokensIn: usage.tokensIn, tokensOut: usage.tokensOut, costUsd: usage.costUsd } });
    return { state: "done", status: "NEEDS_REVIEW", decision: { decision: "NEEDS_REVIEW", confidence: 0, reasons } };
  }
}
