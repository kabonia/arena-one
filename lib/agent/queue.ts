import "server-only";
import { Queue } from "bullmq";
import { createQueueConnection } from "@/lib/redis";
import { log } from "@/lib/log";

export const QUEUE = "applications";
export type ApplicationJob = { applicationId: string };

const store = globalThis as unknown as { applicationQueue?: Queue<ApplicationJob> };
export const getQueue = () => {
  if (!store.applicationQueue) {
    store.applicationQueue = new Queue<ApplicationJob>(QUEUE, { connection: createQueueConnection(), defaultJobOptions: { removeOnComplete: true, removeOnFail: 1000 } });
    store.applicationQueue.on("error", (error) => log.warn("queue.error", { error }));
  }
  return store.applicationQueue;
};

/** Redis не ответил: заявка остаётся в базе со статусом NEW, её подберёт обход в воркере. */
export async function enqueueApplication(applicationId: string): Promise<boolean> {
  try {
    await Promise.race([
      getQueue().add("process", { applicationId }, { jobId: applicationId }),
      new Promise((_, reject) => setTimeout(() => reject(new Error("Redis не ответил за 2 с")), 2000)),
    ]);
    return true;
  } catch (error) {
    log.warn("queue.enqueue_failed", { applicationId, error });
    return false;
  }
}
