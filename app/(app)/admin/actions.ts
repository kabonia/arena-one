"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { categorySchema, saveCategory, savePage } from "@/lib/admin/content";
import { applyToEvents, bulkSchema, completeEvent, completeSchema, deleteProgramItem, eventSchema, programSchema, saveEvent, saveProgramItem } from "@/lib/admin/events";
import { applyToUsers, assignCoach, assignSchema, inviteStaff, resendInvite, resetAvatar, softDeleteUser, staffInviteSchema, userBulkSchema, verifyCoach } from "@/lib/admin/users";
import { agentSettingsSchema, saveAgentSettings } from "@/lib/agent/settings";
import { briefSchema, eventDraft } from "@/lib/agent/summary";
import { decideByAdmin, reviewSchema } from "@/lib/applications/review";
import { authorize, type Actor } from "@/lib/auth/guards";
import { CONTENT_TAG } from "@/lib/content/queries";
import { PAGE_SLUGS } from "@/lib/content/schema";
import { EVENTS_TAG } from "@/lib/events/queries";
import { applyToPreorders, deleteProduct, MERCH_TAG, preorderBulkSchema, productSchema, saveProduct } from "@/lib/merch/service";
import { ok, type Result } from "@/lib/result";
import { formToObject, parseInput } from "@/lib/validation";

const id = z.string().min(1).max(40);

/** Роль, разбор ввода, действие, сброс кеша публичных страниц. Одинаково для всей админки. */
async function run<S extends z.ZodType, T>(schema: S, raw: unknown, work: (actor: Actor, input: z.output<S>) => Promise<Result<T>>, tag?: string): Promise<Result<T>> {
  const actor = await authorize("ADMIN");
  if (!actor.ok) return actor;
  const input = parseInput(schema, raw);
  if (!input.ok) return input;
  const result = await work(actor.data, input.data);
  if (result.ok) {
    if (tag) revalidateTag(tag);
    revalidatePath("/admin", "layout");
  }
  return result;
}

export async function saveEventAction(eventId: string | null, form: FormData) {
  const result = await run(eventSchema, formToObject(form), (actor, input) => saveEvent(actor, eventId === null ? null : id.parse(eventId), input), EVENTS_TAG);
  if (result.ok && eventId === null) redirect(`/admin/events/${result.data.id}`);
  return result;
}
export async function bulkEventsAction(form: FormData) {
  const result = await run(bulkSchema, formToObject(form), applyToEvents, EVENTS_TAG);
  if (result.ok) redirect("/admin");
  return result;
}
export async function saveProgramAction(eventId: string, form: FormData) {
  return run(programSchema, formToObject(form), (actor, input) => saveProgramItem(actor, id.parse(eventId), input), EVENTS_TAG);
}
export async function deleteProgramAction(eventId: string, itemId: string) {
  return run(z.object({ eventId: id, itemId: id }), { eventId, itemId }, (actor, input) => deleteProgramItem(actor, input.eventId, input.itemId), EVENTS_TAG);
}
export async function completeEventAction(eventId: string, form: FormData) {
  return run(completeSchema, formToObject(form), (actor, input) => completeEvent(actor, id.parse(eventId), input.winnerIds), EVENTS_TAG);
}
export async function draftAction(form: FormData) {
  return run(briefSchema, formToObject(form), async (_, input) => ok(await eventDraft(input)));
}

export async function decideAction(applicationId: string, form: FormData) {
  const result = await run(reviewSchema, formToObject(form), (actor, input) => decideByAdmin(actor, id.parse(applicationId), input), EVENTS_TAG);
  // Сразу к следующей заявке
  if (result.ok) redirect("/admin/review");
  return result;
}

export async function bulkUsersAction(form: FormData) {
  const result = await run(userBulkSchema, formToObject(form), applyToUsers);
  if (result.ok) redirect("/admin/users");
  return result;
}
export async function verifyCoachAction(userId: string) { return run(id, userId, verifyCoach, EVENTS_TAG); }
export async function resetAvatarAction(userId: string) { return run(id, userId, resetAvatar); }
export async function resendInviteAction(userId: string) { return run(id, userId, resendInvite); }
export async function assignCoachAction(userId: string, form: FormData) {
  return run(assignSchema, formToObject(form), (actor, input) => assignCoach(actor, id.parse(userId), input.coachId ?? null));
}
export async function inviteStaffAction(form: FormData) { return run(staffInviteSchema, formToObject(form), inviteStaff); }
export async function deleteUserAction(userId: string) {
  const result = await run(id, userId, softDeleteUser, EVENTS_TAG);
  if (result.ok) redirect("/admin/users");
  return result;
}

export async function saveProductAction(productId: string | null, form: FormData) {
  return run(productSchema, formToObject(form), (actor, input) => saveProduct(actor, productId === null ? null : id.parse(productId), input), MERCH_TAG);
}
export async function deleteProductAction(productId: string) { return run(id, productId, deleteProduct, MERCH_TAG); }
export async function bulkPreordersAction(form: FormData) {
  const result = await run(preorderBulkSchema, formToObject(form), applyToPreorders);
  if (result.ok) redirect("/admin/merch");
  return result;
}

export async function saveSettingsAction(form: FormData) {
  return run(agentSettingsSchema, formToObject(form), async (actor, input) => { await saveAgentSettings(actor.id, input); return ok(null); });
}
export async function savePageAction(slug: string, form: FormData) {
  return run(z.object({ slug: z.enum(PAGE_SLUGS), form: z.record(z.string(), z.unknown()) }), { slug, form: formToObject(form) }, (actor, input) => savePage(actor, input.slug, input.form), CONTENT_TAG);
}
export async function saveCategoryAction(categoryId: string, form: FormData) {
  return run(categorySchema, formToObject(form), (actor, input) => saveCategory(actor, id.parse(categoryId), input));
}
