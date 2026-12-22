import { z } from "zod";
import { isAgentRequest } from "@/lib/agent/api-key";
import { enqueueApplication } from "@/lib/agent/queue";
import { processApplication } from "@/lib/agent/pipeline";
import { applicationExists } from "@/lib/applications/queries";
import { handle, readJson, respond } from "@/lib/http";
import { fail, ok } from "@/lib/result";
import { parseInput } from "@/lib/validation";

const body = z.object({ dryRun: z.boolean().default(false) });

/** Поставить заявку в очередь или прогнать её вхолостую и сразу получить решение. */
export const POST = handle(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  if (!isAgentRequest(request)) return respond(fail("UNAUTHORIZED", "Нужен действующий ключ агента"));
  const input = parseInput(body, (await readJson(request)) ?? {});
  if (!input.ok) return respond(input);
  const { id } = await params;
  if (!(await applicationExists(id))) return respond(fail("NOT_FOUND", "Заявка не найдена"));
  if (input.data.dryRun) return respond(ok(await processApplication(id, { dryRun: true })));
  return respond(ok({ queued: await enqueueApplication(id) }), 202);
});
