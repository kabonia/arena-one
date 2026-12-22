export type StepEvent = { step: string; payload?: unknown; error?: string; durationMs: number };
export type StepOptions = { timeoutMs?: number; retries?: number; backoffMs?: number };
export const STEP_DEFAULTS = { timeoutMs: 30_000, retries: 3, backoffMs: 1000 };

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Шаг с таймаутом и тремя повторами: 1 с, 2 с, 4 с. Каждая попытка попадает в журнал. */
export async function runStep<T>(step: string, fn: (signal: AbortSignal) => Promise<T> | T, record: (e: StepEvent) => Promise<void>, summarize: (result: T) => unknown, options: StepOptions = {}): Promise<T> {
  const { timeoutMs, retries, backoffMs } = { ...STEP_DEFAULTS, ...options };
  for (let attempt = 0; ; attempt++) {
    const started = Date.now();
    const controller = new AbortController();
    let timer: NodeJS.Timeout | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(new Error(`Таймаут шага ${step}: ${timeoutMs} мс`)); }, timeoutMs); });
      const result = await Promise.race([Promise.resolve(fn(controller.signal)), timeout]);
      await record({ step, payload: summarize(result), durationMs: Date.now() - started });
      return result;
    } catch (error) {
      await record({ step, error: message(error), durationMs: Date.now() - started });
      if (attempt >= retries) throw error;
      await wait(backoffMs * 2 ** attempt);
    } finally {
      clearTimeout(timer);
    }
  }
}
