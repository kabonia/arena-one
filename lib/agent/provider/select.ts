import type { AiProvider } from "@/lib/agent/provider/provider";
import { LocalProvider } from "@/lib/agent/provider/local";
import { OpenAiCompatibleProvider } from "@/lib/agent/provider/openai-compatible";
import { getEnv } from "@/lib/env";

export function getProvider(): AiProvider {
  const env = getEnv();
  if (env.AI_PROVIDER === "local") return new LocalProvider();
  if (!env.AI_API_KEY || !env.AI_BASE_URL) throw new Error("AI_PROVIDER=openai-compatible требует AI_API_KEY и AI_BASE_URL");
  return new OpenAiCompatibleProvider({ baseUrl: env.AI_BASE_URL, apiKey: env.AI_API_KEY, model: env.AI_MODEL, priceIn: env.AI_PRICE_IN_PER_MTOK, priceOut: env.AI_PRICE_OUT_PER_MTOK });
}
