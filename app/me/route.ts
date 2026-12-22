import { NextResponse } from "next/server";
import { getActor, homeOf } from "@/lib/auth/guards";

export async function GET() {
  const to = homeOf(await getActor());
  // Относительный Location: за прокси request.url содержит внутренний адрес
  return new NextResponse(null, { status: 307, headers: { Location: to, "Cache-Control": "no-store" } });
}
