import "dotenv/config";
import { Worker } from "bullmq";
import { processApplication, STALE_MS } from "@/lib/agent/pipeline";
import { enqueueApplication, getQueue, QUEUE, type ApplicationJob } from "@/lib/agent/queue";
import { db } from "@/lib/db";
import { log } from "@/lib/log";
import { createQueueConnection } from "@/lib/redis";

/** Подбирает заявки, которые не попали в очередь или зависли. */
async function sweep() {
  const lost = await db.application.findMany({
    where: { OR: [{ status: "NEW", createdAt: { lt: new Date(Date.now() - 30_000) } }, { status: "PROCESSING", runs: { none: { startedAt: { gt: new Date(Date.now() - STALE_MS) } } } }] },
    select: { id: true }, take: 100,
  });
  for (const { id } of lost) await enqueueApplication(id);
  if (lost.length) log.info("worker.swept", { count: lost.length });
}

const worker = new Worker<ApplicationJob>(QUEUE, (job) => processApplication(job.data.applicationId), { connection: createQueueConnection(), concurrency: 4 });
worker.on("failed", (job, error) => log.error("worker.job_failed", { applicationId: job?.data.applicationId, error }));
worker.on("error", (error) => log.error("worker.error", { error }));
const timer = setInterval(() => void sweep().catch((error) => log.error("worker.sweep_failed", { error })), 60_000);
await sweep();
log.info("worker.ready");

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    clearInterval(timer);
    // Без связи с Redis закрытие ждало бы вечно. Недоделанную заявку подберёт следующий воркер
    setTimeout(() => { log.warn("worker.forced_exit"); process.exit(1); }, 10_000);
    await worker.close();
    await getQueue().close();
    await db.$disconnect();
    process.exit(0);
  });
}
