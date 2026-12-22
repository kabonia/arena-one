import { test as base, expect, type Page } from "@playwright/test";
import { DEMO_PASSWORD } from "@/prisma/seed-data";

export { expect };
export type Role = "admin" | "coach" | "newCoach" | "athlete" | "parent";
/** Демо-кабинеты: четвёртый тренер ещё не подтверждён. */
export const EMAILS: Record<Role, string> = { admin: "admin@arena-one.local", coach: "coach@arena-one.local", newCoach: "coach4@arena-one.local", athlete: "athlete@arena-one.local", parent: "parent@arena-one.local" };
export const stateOf = (role: Role) => `test-results/auth/${role}.json`;

/** Любая ошибка в консоли роняет сценарий. Обрыв связи, который сценарий устроил сам, ошибкой не считаем. */
export const test = base.extend<{ errors: string[] }>({
  errors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error" && !/^Failed to (load resource|fetch RSC payload)/.test(message.text())) errors.push(message.text()); });
    await use(errors);
    expect(errors, "ошибки в консоли").toEqual([]);
  }, { auto: true }],
});

export async function signIn(page: Page, email: string, password = DEMO_PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Пароль").fill(password);
  await page.getByRole("button", { name: "Войти" }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
}
