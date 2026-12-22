import "server-only";
import { Prisma } from "@prisma/client";
import { normalize, normalizedHash } from "@/lib/agent/normalize";
import { enqueueApplication } from "@/lib/agent/queue";
import type { ApplicationPayload } from "@/lib/applications/schema";
import { today } from "@/lib/dates";
import { db } from "@/lib/db";
import { fail, ok, type Result } from "@/lib/result";

export async function submitApplication(eventId: string, payload: ApplicationPayload, submittedById: string | null): Promise<Result<{ id: string; created: boolean }>> {
  const event = await db.event.findFirst({ where: { id: eventId, published: true, deletedAt: null } });
  if (!event) return fail("NOT_FOUND", "Мероприятие не найдено или снято с публикации");
  if (event.startDate <= today()) return fail("CONFLICT", "Приём заявок закрыт: мероприятие уже началось");
  const hash = normalizedHash(eventId, normalize(payload, event.startDate));
  try {
    const app = await db.application.create({ data: { eventId, formPayload: payload as Prisma.InputJsonObject, normalizedHash: hash, submittedById } });
    await enqueueApplication(app.id);
    return ok({ id: app.id, created: true });
  } catch (error) {
    // Повторная отправка тех же данных: та же заявка
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const app = await db.application.findUniqueOrThrow({ where: { normalizedHash: hash } });
      return ok({ id: app.id, created: false });
    }
    throw error;
  }
}
