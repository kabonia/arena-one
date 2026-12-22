import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runStep, STEP_DEFAULTS, type StepEvent } from "@/lib/agent/step";

describe("шаг пайплайна", () => {
  let events: StepEvent[];
  const record = async (e: StepEvent) => { events.push(e); };
  beforeEach(() => { events = []; vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("таймаут 30 секунд, три повтора, первая пауза 1 секунда", () => expect(STEP_DEFAULTS).toEqual({ timeoutMs: 30_000, retries: 3, backoffMs: 1000 }));

  it("успех с первого раза пишет одно событие", async () => {
    await expect(runStep("normalize", () => 7, record, (r) => ({ r }))).resolves.toBe(7);
    expect(events).toEqual([{ step: "normalize", payload: { r: 7 }, durationMs: 0 }]);
  });

  it("повторяет с паузами 1, 2 и 4 секунды", async () => {
    const calls: number[] = [];
    const promise = runStep("extract", () => { calls.push(Date.now()); if (calls.length < 4) throw new Error("сеть"); return "ok"; }, record, () => null);
    await vi.runAllTimersAsync();
    await expect(promise).resolves.toBe("ok");
    expect(calls.map((t) => t - calls[0]!)).toEqual([0, 1000, 3000, 7000]);
    expect(events.map((e) => e.error)).toEqual(["сеть", "сеть", "сеть", undefined]);
  });

  it("после трёх повторов отдаёт ошибку", async () => {
    const fn = vi.fn(() => Promise.reject(new Error("нет ответа")));
    const promise = runStep("extract", fn, record, () => null);
    const failure = expect(promise).rejects.toThrow("нет ответа");
    await vi.runAllTimersAsync();
    await failure;
    expect(fn).toHaveBeenCalledTimes(4);
  });

  it("зависший шаг прерывается, а его сигнал отменён", async () => {
    let signal: AbortSignal | undefined;
    const promise = runStep("extract", (s) => { signal = s; return new Promise(() => undefined); }, record, () => null, { retries: 0 });
    const failure = expect(promise).rejects.toThrow("Таймаут шага extract: 30000 мс");
    await vi.advanceTimersByTimeAsync(30_000);
    await failure;
    expect(signal?.aborted).toBe(true);
  });

  it("не-ошибку тоже записывает", async () => {
    const promise = runStep("act", () => { throw "строка"; }, record, () => null, { retries: 0 });
    await expect(promise).rejects.toBe("строка");
    expect(events[0]!.error).toBe("строка");
  });
});
