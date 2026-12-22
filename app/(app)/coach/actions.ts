"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { athleteSummary, periodSchema } from "@/lib/agent/summary";
import { authorize, canAccessAthlete, type Actor } from "@/lib/auth/guards";
import type { Resource } from "@/lib/auth/permissions";
import {
  addNote, announce, announcementSchema, attendanceSchema, awardAchievement, awardSchema, correctionSchema, correctMetric, markAttendance, metricsSchema, noteSchema, rateTechnique, recordMetrics, techniqueSchema,
} from "@/lib/coach/service";
import { fail, ok, type Result } from "@/lib/result";
import { formToObject, parseInput } from "@/lib/validation";

/** Роль, затем связь с этим спортсменом, затем разбор ввода. Порядок общий для всех действий. */
async function forAthlete<S extends z.ZodType, T>(athleteId: string, resource: Resource, action: "read" | "write", schema: S, raw: unknown, run: (actor: Actor, input: z.output<S>) => Promise<Result<T>>): Promise<Result<T>> {
  const actor = await authorize("COACH", "ADMIN");
  if (!actor.ok) return actor;
  if (typeof athleteId !== "string" || !(await canAccessAthlete(actor.data, athleteId, resource, action))) return fail("FORBIDDEN", "Это не ваш спортсмен");
  const input = parseInput(schema, raw);
  if (!input.ok) return input;
  const result = await run(actor.data, input.data);
  if (result.ok && action === "write") revalidatePath("/coach", "layout");
  return result;
}

export async function recordMetricsAction(athleteId: string, form: FormData) {
  return forAthlete(athleteId, "metrics", "write", metricsSchema, formToObject(form), (actor, input) => recordMetrics(actor, athleteId, input));
}
export async function correctMetricAction(athleteId: string, form: FormData) {
  return forAthlete(athleteId, "metrics", "write", correctionSchema, formToObject(form), (actor, input) => correctMetric(actor, athleteId, input));
}
export async function rateTechniqueAction(athleteId: string, raw: { tagId: string; level: number }) {
  return forAthlete(athleteId, "athlete", "write", techniqueSchema, raw, (actor, input) => rateTechnique(actor, athleteId, input));
}
export async function addNoteAction(athleteId: string, form: FormData) {
  return forAthlete(athleteId, "athlete", "write", noteSchema, formToObject(form), (actor, input) => addNote(actor, athleteId, input.body));
}
export async function awardAction(athleteId: string, form: FormData) {
  return forAthlete(athleteId, "achievements", "write", awardSchema, formToObject(form), (actor, input) => awardAchievement(actor, athleteId, input.achievementId));
}
export async function summaryAction(athleteId: string, days: number) {
  return forAthlete(athleteId, "athlete", "read", periodSchema, { days }, async (_, input) => ok(await athleteSummary(athleteId, input.days)));
}

export async function attendanceAction(raw: { bookingId: string; date: string; present: string }) {
  const actor = await authorize("COACH", "ADMIN");
  if (!actor.ok) return actor;
  const input = parseInput(attendanceSchema, raw);
  if (!input.ok) return input;
  const result = await markAttendance(actor.data, input.data);
  if (result.ok) revalidatePath("/coach", "layout");
  return result;
}
export async function announceAction(eventId: string, form: FormData) {
  const actor = await authorize("COACH", "ADMIN");
  if (!actor.ok) return actor;
  const input = parseInput(announcementSchema, formToObject(form));
  if (!input.ok) return input;
  const result = await announce(actor.data, String(eventId), input.data.body);
  if (result.ok) revalidatePath("/coach", "layout");
  return result;
}
