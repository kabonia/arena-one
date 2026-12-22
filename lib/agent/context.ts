import "server-only";
import type { ApplicationStatus } from "@prisma/client";
import { normalize } from "@/lib/agent/normalize";
import type { Normalized, RuleContext } from "@/lib/agent/types";
import { today } from "@/lib/dates";
import type { Db } from "@/lib/db";
import { TAKEN } from "@/lib/events/queries";
import { loadCategories } from "@/lib/judo/category-store";

const ACTIVE: ApplicationStatus[] = ["NEW", "PROCESSING", "NEEDS_REVIEW", "AUTO_CONFIRMED", "CONFIRMED", "AUTO_WAITLIST", "WAITLIST"];

/** Всё, что правилам нужно знать из базы. Сами правила остаются чистыми. */
export async function loadContext(client: Db, app: { id: string; eventId: string; submittedById: string | null }, n: Normalized): Promise<RuleContext> {
  const event = await client.event.findUniqueOrThrow({ where: { id: app.eventId }, include: { ageGroup: true } });
  const [taken, categories, others, account] = await Promise.all([
    client.booking.count({ where: { eventId: event.id, status: { in: [...TAKEN] } } }),
    n.ageGroup && n.gender ? loadCategories(client, n.ageGroup, n.gender) : [],
    client.application.findMany({ where: { eventId: event.id, id: { not: app.id }, status: { in: ACTIVE } }, select: { formPayload: true } }),
    n.athleteEmail ? client.user.findUnique({ where: { email: n.athleteEmail }, include: { athleteProfile: true, childLinks: { where: { status: "ACTIVE" } }, bookings: { where: { status: { in: ["CONFIRMED", "WAITLIST"] } }, include: { event: true } } } }) : null,
  ]);
  const clash = others.some((o) => {
    const other = normalize(o.formPayload as Record<string, unknown>, event.startDate);
    return (!!n.athleteEmail && other.athleteEmail === n.athleteEmail) || (!!n.submitter.phone && other.submitter.phone === n.submitter.phone && other.birthDate === n.birthDate);
  });
  const by = app.submittedById;
  const trusted = !!account && !!by && account.role === "ATHLETE" && account.status !== "BLOCKED" && (account.id === by || account.athleteProfile?.coachId === by || account.childLinks.some((l) => l.parentId === by) || (await client.user.findUnique({ where: { id: by } }))?.role === "ADMIN");
  const bookings = account?.bookings ?? [];
  return {
    today: today(),
    event: { id: event.id, startDate: event.startDate, endDate: event.endDate, capacity: event.capacity, ageGroup: event.ageGroup?.code ?? null, gender: event.gender, published: event.published && !event.deletedAt },
    taken, categories,
    // Не владельцу кабинета не сообщаем, что спортсмен уже записан: это видно только человеку на ревью
    duplicate: trusted && bookings.some((b) => b.eventId === event.id) ? "booking" : clash ? "active-application" : "none",
    dateConflict: bookings.find((b) => b.eventId !== event.id && b.event.startDate <= event.endDate && event.startDate <= b.event.endDate)?.event.title ?? null,
    foreignAccount: !!account && !trusted,
  };
}
