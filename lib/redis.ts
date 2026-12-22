import "server-only";
import IORedis from "ioredis";
import { getEnv } from "@/lib/env";

const store = globalThis as unknown as { redis?: IORedis };

/** Быстрые команды (лимиты): при недоступном Redis сразу ошибка, без очереди. */
export function getRedis(): IORedis {
  store.redis ??= new IORedis(getEnv().REDIS_URL, { maxRetriesPerRequest: 1, connectTimeout: 1500, commandTimeout: 1500, lazyConnect: true })
    .on("error", () => undefined);
  return store.redis;
}
/** BullMQ сам управляет повторами, поэтому maxRetriesPerRequest: null. */
export const createQueueConnection = () => new IORedis(getEnv().REDIS_URL, { maxRetriesPerRequest: null });
