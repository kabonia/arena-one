import { describe, expect, it, vi } from "vitest";
import { hit, ipFrom, LIMITS } from "@/lib/auth/rate-limit";

vi.mock("@/lib/redis", () => ({ getRedis: () => ({ eval: () => Promise.reject(new Error("connection refused")) }) }));

describe("лимиты без Redis", () => {
  it("считаем в памяти: лимит не исчезает", async () => {
    for (let i = 0; i < LIMITS.recoveryEmail.max; i++) expect(await hit("recoveryEmail", "a@example.test")).toBe(true);
    expect(await hit("recoveryEmail", "a@example.test")).toBe(false);
    expect(await hit("recoveryEmail", "b@example.test")).toBe(true);
  });
  it("окно прошло: счёт с начала", async () => {
    vi.useFakeTimers();
    for (let i = 0; i <= LIMITS.recoveryEmail.max; i++) await hit("recoveryEmail", "c@example.test");
    vi.advanceTimersByTime(LIMITS.recoveryEmail.windowSec * 1000 + 1);
    expect(await hit("recoveryEmail", "c@example.test")).toBe(true);
    vi.useRealTimers();
  });
});

describe("адрес клиента", () => {
  it.each<[Record<string, string>, string]>([
    [{ "x-forwarded-for": "6.6.6.6, 10.0.0.1" }, "10.0.0.1"], [{ "x-real-ip": "10.0.0.2" }, "10.0.0.2"], [{}, "local"],
  ])("%o", (headers, ip) => expect(ipFrom(new Headers(headers))).toBe(ip));
});
