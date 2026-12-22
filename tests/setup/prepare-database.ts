import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { PrismaClient } from "@prisma/client";

const run = promisify(execFile);

/** Чистая схема, миграции и справочники. Демо-данные нужны только сценариям в браузере. */
export async function prepareDatabase(url: string, demo: boolean) {
  const name = new URL(url).pathname.slice(1);
  if (!/_(test|e2e)$/.test(name)) throw new Error(`База «${name}» не похожа на тестовую: имя должно оканчиваться на _test или _e2e`);
  const client = new PrismaClient({ datasourceUrl: url });
  try {
    await client.$executeRawUnsafe("DROP SCHEMA IF EXISTS public CASCADE");
    await client.$executeRawUnsafe("CREATE SCHEMA public");
  } catch (error) {
    // Базы ещё нет: её создаст migrate deploy
    if (!/does not exist/.test(String(error))) throw error;
  } finally {
    await client.$disconnect();
  }
  const env = { ...process.env, DATABASE_URL: url, NODE_ENV: "production" as const, SEED_DEMO: String(demo) };
  await run("pnpm", ["exec", "prisma", "migrate", "deploy"], { env });
  await run("pnpm", ["db:seed"], { env });
}
