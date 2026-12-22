import "server-only";
import { db } from "@/lib/db";
import { getRedis } from "@/lib/redis";

export async function checkHealth() {
  const [database, redis] = await Promise.all([db.$queryRaw`SELECT 1`.then(() => true, () => false), getRedis().ping().then(() => true, () => false)]);
  return { database, redis };
}
