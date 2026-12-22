import type { APIRequestContext } from "@playwright/test";
import { form } from "@/tests/support/form";
import { expect } from "@/tests/e2e/support/test";

/** Заявка мимо формы: для сценариев, где важно то, что происходит после неё. */
export async function apply(request: APIRequestContext, over: Record<string, unknown> = {}) {
  const payload = form(over);
  const response = await request.post("/api/applications", { headers: { origin: "http://localhost:3100" }, data: { ...payload, eventId: "seed-event-6", website: "", elapsedMs: 20_000 } });
  expect(response.status()).toBe(202);
  return { payload, id: ((await response.json()) as { id: string }).id };
}
