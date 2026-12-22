import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { getEnv } from "@/lib/env";

const digest = (s: string) => createHash("sha256").update(s).digest();

/** Несколько ключей через запятую: новый добавили, клиентов перевели, старый убрали. */
export function isAgentRequest(request: Request): boolean {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  const keys = (getEnv().AGENT_API_KEY ?? "").split(",").map((k) => k.trim()).filter((k) => k.length >= 24);
  if (!token) return false;
  return keys.map((k) => timingSafeEqual(digest(k), digest(token))).some(Boolean);
}
