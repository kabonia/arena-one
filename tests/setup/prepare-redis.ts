import { Queue } from "bullmq";
import IORedis from "ioredis";

/** Убираем задачи и счётчики лимитов прошлых прогонов. Чужие ключи в той же базе Redis не трогаем. */
export async function prepareRedis(url: string) {
  const connection = new IORedis(url, { maxRetriesPerRequest: null });
  const queue = new Queue("applications", { connection });
  await queue.obliterate({ force: true });
  await queue.close();
  const limits = await connection.keys("rl:*");
  if (limits.length) await connection.del(limits);
  await connection.quit();
}
