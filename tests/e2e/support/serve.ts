import { spawn, type ChildProcess } from "node:child_process";
import { rm } from "node:fs/promises";
import { prepareDatabase } from "@/tests/setup/prepare-database";
import { prepareRedis } from "@/tests/setup/prepare-redis";

/** Всё, чего ждут сценарии: чистая база с демо-данными, свежая сборка на ней и воркер очереди. */
const children: ChildProcess[] = [];
const stop = () => { for (const child of children) child.kill("SIGTERM"); };

function start(command: string, args: string[], ready?: RegExp): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "inherit"] });
    children.push(child);
    child.stdout.on("data", (chunk: Buffer) => { const text = chunk.toString(); process.stdout.write(text); if (ready?.test(text)) resolve(); });
    child.on("exit", (code) => { if (code === 0) resolve(); else reject(new Error(`${command} ${args.join(" ")}: код ${code}`)); });
  });
}

process.once("SIGTERM", stop);
process.once("SIGINT", stop);

const bin = (name: string) => `node_modules/.bin/${name}`;
try {
  await Promise.all([
    prepareDatabase(process.env.DATABASE_URL!, true), prepareRedis(process.env.REDIS_URL!),
    // Кеш данных переживает сборку и помнит записи прошлой базы
    rm(".next/cache/fetch-cache", { recursive: true, force: true }),
  ]);
  if (process.env.E2E_REUSE_BUILD !== "1") await start("pnpm", ["build"]);
  await Promise.all([
    start(bin("next"), ["start", "-p", process.env.PORT!], /Ready in/),
    start(bin("tsx"), ["--conditions=react-server", "scripts/worker.ts"], /worker\.ready/),
  ]);
  console.log("e2e.ready");
} catch (error) {
  stop();
  throw error;
}
