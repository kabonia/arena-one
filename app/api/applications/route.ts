import { submitApplication } from "@/lib/applications/submit";
import { MIN_FILL_MS, submitSchema } from "@/lib/applications/schema";
import { getActor } from "@/lib/auth/guards";
import { limitByIp } from "@/lib/auth/rate-limit";
import { handle, readJson, respond, sameOrigin } from "@/lib/http";
import { log } from "@/lib/log";
import { fail, ok } from "@/lib/result";
import { parseInput } from "@/lib/validation";

export const POST = handle(async (request: Request) => {
  if (!sameOrigin(request)) return respond(fail("FORBIDDEN", "Запрос пришёл с чужого сайта"));
  const limited = await limitByIp("application");
  if (limited) return respond(limited);
  const input = parseInput(submitSchema, await readJson(request));
  if (!input.ok) return respond(input);
  const { eventId, website, elapsedMs, ...payload } = input.data;
  if (website || elapsedMs < MIN_FILL_MS) {
    // Боту отвечаем как человеку, чтобы он не подстраивался
    log.warn("application.bot", { eventId, trap: !!website });
    return respond(ok({ id: "accepted" }), 202);
  }
  const actor = await getActor();
  const result = await submitApplication(eventId, payload, actor?.id ?? null);
  return respond(result.ok ? ok({ id: result.data.id }) : result, 202);
});
