import { NextResponse } from "next/server";
import { getActor } from "@/lib/auth/guards";
import { HOME } from "@/lib/auth/permissions";

export async function GET() {
  const actor = await getActor();
  const to = !actor ? "/login" : actor.onboarded ? HOME[actor.role] : "/onboarding";
  // Относительный Location: за прокси request.url содержит внутренний адрес
  return new NextResponse(null, { status: 307, headers: { Location: to, "Cache-Control": "no-store" } });
}
