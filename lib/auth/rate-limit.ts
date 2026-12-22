import "server-only";
import { headers } from "next/headers";
import { getRedis } from "@/lib/redis";
import { log } from "@/lib/log";
import { fail } from "@/lib/result";

/** На сборе вся команда сидит в одной сети отеля, поэтому по IP лимиты мягкие, а по email жёсткий. */
export const LIMITS = {
  login: { max: 10, windowSec: 600 },
  loginIp: { max: 120, windowSec: 600 },
  register: { max: 60, windowSec: 3600 },
  recovery: { max: 20, windowSec: 3600 },
  recoveryEmail: { max: 3, windowSec: 3600 },
  application: { max: 30, windowSec: 3600 },
  token: { max: 60, windowSec: 3600 },
} as const;
export type LimitName = keyof typeof LIMITS;

const memory = new Map<string, { hits: number; resetAt: number }>();
const SCRIPT = "local n = redis.call('INCR', KEYS[1]) if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end return n";

/** Redis недоступен: считаем в памяти процесса, чтобы лимит не исчез совсем. */
export async function hit(name: LimitName, key: string): Promise<boolean> {
  const { max, windowSec } = LIMITS[name];
  const id = `rl:${name}:${key}`;
  try {
    return Number(await getRedis().eval(SCRIPT, 1, id, windowSec)) <= max;
  } catch (error) {
    log.warn("rate_limit.redis_down", { error });
    const now = Date.now();
    const entry = memory.get(id);
    if (!entry || entry.resetAt < now) {
      if (memory.size > 10_000) memory.clear();
      memory.set(id, { hits: 1, resetAt: now + windowSec * 1000 });
      return true;
    }
    return ++entry.hits <= max;
  }
}

/** Последний адрес X-Forwarded-For дописывает наш прокси, остальные может подделать клиент. */
export const ipFrom = (h: Headers) => h.get("x-forwarded-for")?.split(",").at(-1)?.trim() || h.get("x-real-ip") || "local";

export async function limitByIp(name: LimitName, extra = "") {
  const ip = ipFrom(await headers());
  return (await hit(name, extra ? `${ip}:${extra}` : ip)) ? null : fail("RATE_LIMITED", "Слишком много попыток. Подождите немного и попробуйте снова.");
}
