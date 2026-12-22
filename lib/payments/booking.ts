import "server-only";
import { canAccessAthlete, type Actor } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { paymentProvider } from "@/lib/payments/provider";
import { getBaseUrl } from "@/lib/site";

export async function getPayment(actor: Actor, bookingId: string) {
  const booking = await db.booking.findFirst({ where: { id: bookingId, status: "CONFIRMED" }, include: { event: true, athlete: { select: { firstName: true, lastName: true } } } });
  if (!booking || !(await canAccessAthlete(actor, booking.athleteId, "athlete", "read"))) return null;
  const start = await paymentProvider.start({ bookingId, amount: booking.event.price, description: booking.event.title, returnUrl: `${getBaseUrl()}/pay/${bookingId}` });
  return { booking, start };
}
