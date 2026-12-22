import { z } from "zod";
import { isAgentRequest } from "@/lib/agent/api-key";
import { listForAgent } from "@/lib/applications/queries";
import { handle, respond } from "@/lib/http";
import { fail, ok } from "@/lib/result";
import { parseInput } from "@/lib/validation";

const query = z.object({ status: z.enum(["NEW", "PROCESSING", "NEEDS_REVIEW"]).default("NEW"), limit: z.coerce.number().int().min(1).max(100).default(50) });

export const GET = handle(async (request: Request) => {
  if (!isAgentRequest(request)) return respond(fail("UNAUTHORIZED", "Нужен действующий ключ агента"));
  const input = parseInput(query, Object.fromEntries(new URL(request.url).searchParams));
  return input.ok ? respond(ok(await listForAgent(input.data.status, input.data.limit))) : respond(input);
});
