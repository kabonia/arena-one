import "server-only";
import { z } from "zod";
import { audit, diffOf } from "@/lib/audit";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";

/** Порог из админки главнее окружения. DRY_RUN включает любой из двух источников. */
export async function getAgentSettings() {
  const env = getEnv();
  const row = await db.agentSetting.findUnique({ where: { id: 1 } });
  return { reviewThreshold: row?.reviewThreshold ?? env.AGENT_REVIEW_THRESHOLD, dryRun: env.AGENT_DRY_RUN || (row?.dryRun ?? false), dryRunFromEnv: env.AGENT_DRY_RUN };
}

export const agentSettingsSchema = z.object({
  reviewThreshold: z.coerce.number({ error: "Укажите порог" }).min(0.5, "От 0,5").max(1, "До 1"),
  dryRun: z.literal("on").optional().transform((v) => v === "on"),
});
export async function saveAgentSettings(actorId: string, data: z.output<typeof agentSettingsSchema>) {
  const before = await getAgentSettings();
  await db.$transaction(async (tx) => {
    await tx.agentSetting.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data });
    await audit(tx, { actorId, actorRole: "ADMIN", action: "agent.settings", entity: "AgentSetting", entityId: "1", diff: diffOf(before, data) });
  });
}
