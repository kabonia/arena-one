import { afterEach, describe, expect, it, vi } from "vitest";
import { authConfig } from "@/lib/auth/config";
import { hashPassword, passwordSchema, verifyPassword } from "@/lib/auth/password";
import { ipFrom } from "@/lib/auth/rate-limit";
import { hasValidSignature, issueToken, peekToken } from "@/lib/auth/tokens";
import type { Db } from "@/lib/db";

afterEach(() => { vi.unstubAllEnvs(); });

describe("пароль", () => {
  it.each(["Tatami-Sochi-27", "длинная фраза про дзюдо", "x7!kQ2#mZ9"])("подходит: %s", (p) => expect(passwordSchema.safeParse(p).success).toBe(true));
  it.each([["короткий", "Kuzushi9"], ["из списка частых", "Qwerty12345"], ["из списка частых по-русски", "Йцукен12345"], ["из трёх разных знаков", "abcabcabcabc"], ["длиннее 128", "а1".repeat(65)]])("не подходит, %s", (_, p) => expect(passwordSchema.safeParse(p).success).toBe(false));
  it("хранится как Argon2id", async () => {
    const hash = await hashPassword("Tatami-Sochi-27");
    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(await verifyPassword(hash, "Tatami-Sochi-27")).toBe(true);
    expect(await verifyPassword(hash, "Tatami-Sochi-28")).toBe(false);
  });
  it("нет пользователя или пароля: отказ за то же время", async () => { expect(await verifyPassword(null, "decoy-password-for-timing")).toBe(false); expect(await verifyPassword(undefined, "x")).toBe(false); });
});

describe("подпись ссылок", () => {
  const saved: { tokenHash: string }[] = [];
  const client = { authToken: { updateMany: async () => ({ count: 0 }), create: async ({ data }: { data: { tokenHash: string } }) => { saved.push(data); } } } as unknown as Db;

  it("действует только для своего вида", async () => {
    const token = await issueToken(client, "user-1", "INVITE");
    expect(hasValidSignature(token, "INVITE")).toBe(true);
    expect(hasValidSignature(token, "PASSWORD_RESET")).toBe(false);
  });
  it("в базе лежит хеш, а не сама ссылка", async () => { const token = await issueToken(client, "user-1", "INVITE"); expect(saved.at(-1)!.tokenHash).toMatch(/^[0-9a-f]{64}$/); expect(token).not.toContain(saved.at(-1)!.tokenHash); });
  it("подделка отсекается до обращения к базе", async () => { const token = await issueToken(client, "user-1", "INVITE"); for (const bad of ["", "abc", "a.b", `${token}x`, `x${token}`, token.split(".")[0]!]) { expect(hasValidSignature(bad, "INVITE")).toBe(false); expect(await peekToken(bad, "INVITE")).toBeNull(); } });
  it("без секрета ссылки не выдаются", async () => { vi.stubEnv("AUTH_SECRET", ""); await expect(issueToken(client, "user-1", "INVITE")).rejects.toThrow("AUTH_SECRET"); });
});

describe("сессия", () => {
  const { jwt, session } = authConfig.callbacks;
  it("в токене только id, роль и версия", () => expect(jwt({ token: { name: "Артём", email: "a@b.test" }, user: { id: "1", role: "ATHLETE", sessionVersion: 3 } } as unknown as Parameters<typeof jwt>[0])).toEqual({ uid: "1", role: "ATHLETE", sv: 3, name: undefined, email: undefined, picture: undefined }));
  it("при продлении токен не меняется", () => { const token = { uid: "1", role: "ATHLETE", sv: 3 }; expect(jwt({ token } as unknown as Parameters<typeof jwt>[0])).toEqual(token); });
  it("наружу уходит то же самое", () => expect(session({ session: { expires: "2027-01-01" }, token: { uid: "1", role: "COACH", sv: 0 } } as unknown as Parameters<typeof session>[0])).toEqual({ expires: "2027-01-01", user: { id: "1", role: "COACH", sessionVersion: 0 } }));
});

describe("адрес для лимитов", () => {
  it("верит только последнему адресу: его дописал наш прокси", () => expect(ipFrom(new Headers({ "x-forwarded-for": "1.1.1.1, 2.2.2.2" }))).toBe("2.2.2.2"));
  it("запасные варианты", () => { expect(ipFrom(new Headers({ "x-real-ip": "3.3.3.3" }))).toBe("3.3.3.3"); expect(ipFrom(new Headers())).toBe("local"); });
});
