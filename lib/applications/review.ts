import "server-only";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { act, CapacityError } from "@/lib/agent/act";
import { normalize, titleCase, toE164 } from "@/lib/agent/normalize";
import type { Normalized } from "@/lib/agent/types";
import { audit, diffOf } from "@/lib/audit";
import type { Actor } from "@/lib/auth/guards";
import { ageOn, dateOnly } from "@/lib/dates";
import { db } from "@/lib/db";
import { AGE_RANGE_TEXT, ageGroupOn } from "@/lib/judo/age-groups";
import { RANKS } from "@/lib/judo/ranks";
import { fail, ok, type Result } from "@/lib/result";

const text = (label: string, max = 100) => z.string({ error: `${label}: заполните` }).trim().min(1, `${label}: заполните`).max(max);
export const reviewSchema = z.object({
  outcome: z.enum(["CONFIRM", "WAITLIST", "REJECT"], { error: "Выберите решение" }),
  reason: z.string().trim().max(500).optional(),
  lastName: text("Фамилия", 60), firstName: text("Имя", 60), middleName: z.string().trim().max(60).optional(),
  birthDate: z.iso.date("Дата рождения: проверьте"), gender: z.enum(["MALE", "FEMALE"]), city: text("Город", 60), athleteEmail: z.string().trim().toLowerCase().pipe(z.email("Проверьте email")),
  weightKg: z.coerce.number({ error: "Укажите вес" }).min(20).max(200), weightCategory: z.string().regex(/^[+-]\d{2,3}$/, "Категория вида -60 или +90"), rank: z.enum(RANKS), experienceYears: z.coerce.number().int().min(0).max(15), club: text("Клуб"),
  emergencyContactName: text("Экстренный контакт"), emergencyContactPhone: z.string().transform((v, ctx) => { const p = toE164(v); if (!p) ctx.addIssue({ code: "custom", message: "Проверьте телефон" }); return p ?? ""; }),
}).refine((v) => v.outcome !== "REJECT" || !!v.reason, { path: ["reason"], message: "Напишите причину: она уйдёт заявителю" });

/** Решение админа перекрывает агента в любой момент и всегда попадает в журнал. */
export async function decideByAdmin(actor: Actor, id: string, input: z.output<typeof reviewSchema>): Promise<Result<{ status: string }>> {
  const app = await db.application.findUnique({ where: { id }, include: { event: true } });
  if (!app) return fail("NOT_FOUND", "Заявка не найдена");
  const { outcome, reason, ...edits } = input;
  const before = { ...normalize(app.formPayload as Record<string, unknown>, app.event.startDate), ...((app.reviewed as Partial<Normalized> | null) ?? {}) };
  const birth = dateOnly(edits.birthDate);
  const fixed = { ...edits, lastName: titleCase(edits.lastName), firstName: titleCase(edits.firstName), middleName: edits.middleName ? titleCase(edits.middleName) : null, ageGroup: ageGroupOn(birth, app.event.startDate), age: ageOn(birth, app.event.startDate) };
  const normalized: Normalized = { ...before, ...fixed };
  if (outcome !== "REJECT") {
    if (app.event.deletedAt) return fail("CONFLICT", "Мероприятие удалено, принять заявку нельзя");
    if (!normalized.ageGroup) return fail("VALIDATION", "Проверьте поля формы", { birthDate: `На дату старта ${normalized.age}, принимаем ${AGE_RANGE_TEXT}` });
    if (!normalized.consentParent || !normalized.consentData) return fail("VALIDATION", "В заявке нет согласий, принять её нельзя");
    const owner = await db.user.findUnique({ where: { email: normalized.athleteEmail! } });
    if (owner && owner.role !== "ATHLETE") return fail("VALIDATION", "Проверьте поля формы", { athleteEmail: "Этот email занят другой ролью" });
    if (owner?.status === "BLOCKED") return fail("VALIDATION", "Проверьте поля формы", { athleteEmail: "Кабинет с этим email заблокирован. Сначала разблокируйте его" });
  }
  const diff = diffOf(before, fixed);
  try {
    const result = await act({ applicationId: id, outcome, normalized, reasons: reason ? [reason] : ["Решение администратора"], by: { actorId: actor.id, role: "ADMIN" } });
    if (Object.keys(diff).length) {
      await db.application.update({ where: { id }, data: { reviewed: JSON.parse(JSON.stringify(fixed)) as Prisma.InputJsonValue } });
      await audit(db, { actorId: actor.id, actorRole: "ADMIN", action: "application.corrected", entity: "Application", entityId: id, diff });
    }
    return ok({ status: result.status });
  } catch (error) {
    if (error instanceof CapacityError) return fail("CONFLICT", error.message);
    throw error;
  }
}
