import { z } from "zod";
import { getLoadout } from "@/lib/athletes/queries";
import { avatarPng } from "@/lib/avatar/render";
import { canSeeAvatar, getActor } from "@/lib/auth/guards";
import { handle, respond } from "@/lib/http";
import { fail } from "@/lib/result";

const widthSchema = z.coerce.number().pipe(z.union([z.literal(96), z.literal(256), z.literal(512)])).catch(96);

export const GET = handle(async (request: Request, { params }: { params: Promise<{ userId: string }> }) => {
  const actor = await getActor();
  if (!actor) return respond(fail("UNAUTHORIZED", "Войдите, чтобы продолжить"));
  const { userId } = await params;
  if (!(await canSeeAvatar(actor, userId))) return respond(fail("FORBIDDEN", "Недостаточно прав"));
  const png = await avatarPng(await getLoadout(userId), widthSchema.parse(new URL(request.url).searchParams.get("w") ?? 96));
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=300" } });
});
