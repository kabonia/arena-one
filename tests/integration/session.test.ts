import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword } from "@/lib/auth/password";
import { LIMITS } from "@/lib/auth/rate-limit";
import { db } from "@/lib/db";
import { makeUser } from "@/tests/support/factory";
import { unique } from "@/tests/support/unique";

vi.unmock("@/lib/auth/session");
const jar = vi.hoisted(() => ({ ip: "", cookies: new Map<string, { value: string; options: Record<string, unknown> }>() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "localhost:3000", "x-forwarded-proto": "http", "x-forwarded-for": jar.ip, cookie: [...jar.cookies].map(([name, c]) => `${name}=${c.value}`).join("; ") }),
  cookies: async () => ({ set: (name: string, value: string, options: Record<string, unknown>) => { jar.cookies.set(name, { value, options }); } }),
}));

const { auth, signIn } = await import("@/lib/auth/session");
const PASSWORD = "Крепкий-Пояс-27";
const passwordHash = await hashPassword(PASSWORD);
const enter = (email: string, password = PASSWORD) => signIn("credentials", { email, password, redirect: false });
const cookie = () => [...jar.cookies].find(([name]) => name.endsWith("session-token"))?.[1];

beforeEach(() => { jar.ip = `session-${unique()}`; jar.cookies.clear(); });

describe("сессия", () => {
  it("верный пароль: cookie только для сервера, внутри кто это и версия, без личных данных", async () => {
    const user = await makeUser("COACH", { passwordHash });
    await enter(` ${user.email.toUpperCase()} `);
    expect(cookie()!.options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    expect(await auth()).toEqual({ expires: expect.any(String), user: { id: user.id, role: "COACH", sessionVersion: user.sessionVersion } });
  });
  it.each([
    ["неверный пароль", { }, "не тот пароль"],
    ["заблокирован", { status: "BLOCKED" as const }, PASSWORD],
    ["удалён", { deletedAt: new Date() }, PASSWORD],
    ["пароль ещё не задан", { passwordHash: null }, PASSWORD],
  ])("не пускает: %s", async (_, data, password) => {
    const user = await makeUser("PARENT", { passwordHash, ...data });
    await expect(enter(user.email, password)).rejects.toMatchObject({ code: "credentials" });
    expect(cookie()).toBeUndefined();
  });
  it("агент по паролю не входит, неизвестный email тоже", async () => {
    await expect(enter((await makeUser("AGENT", { passwordHash })).email)).rejects.toMatchObject({ code: "credentials" });
    await expect(enter(`nobody-${unique()}@example.test`)).rejects.toMatchObject({ code: "credentials" });
    await expect(enter("не email")).rejects.toMatchObject({ code: "credentials" });
  });
  it("после десяти попыток на один email не помогает и верный пароль, даже с другого адреса", async () => {
    const user = await makeUser("PARENT", { passwordHash });
    for (let i = 0; i < LIMITS.login.max; i++) await expect(enter(user.email, "мимо")).rejects.toMatchObject({ code: "credentials" });
    jar.ip = `session-${unique()}`;
    await expect(enter(user.email)).rejects.toMatchObject({ code: "rate_limited" });
    expect(await db.user.findUnique({ where: { id: user.id } })).toMatchObject({ status: "ACTIVE" });
  });
  it("чужая cookie не читается", async () => {
    const user = await makeUser("ADMIN", { passwordHash });
    await enter(user.email);
    const [name] = [...jar.cookies].find(([n]) => n.endsWith("session-token"))!;
    jar.cookies.set(name, { value: `${cookie()!.value.slice(0, -4)}AAAA`, options: {} });
    expect(await auth()).toBeNull();
  });
});
