import { Queue } from "bullmq";
import IORedis from "ioredis";
import type { TestProject } from "vitest/node";
import { prepareDatabase } from "@/tests/setup/prepare-database";

export default async function setup({ config }: TestProject) {
  await prepareDatabase(String(config.env.DATABASE_URL), false);
  // Воркера в тестах нет: убираем за собой задачи прошлых прогонов
  const connection = new IORedis(String(config.env.REDIS_URL), { maxRetriesPerRequest: null });
  const queue = new Queue("applications", { connection });
  await queue.obliterate({ force: true });
  await queue.close();
  await connection.quit();
}
