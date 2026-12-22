import type { TestProject } from "vitest/node";
import { prepareDatabase } from "@/tests/setup/prepare-database";
import { prepareRedis } from "@/tests/setup/prepare-redis";

export default async function setup({ config }: TestProject) {
  await Promise.all([prepareDatabase(String(config.env.DATABASE_URL), false), prepareRedis(String(config.env.REDIS_URL))]);
}
