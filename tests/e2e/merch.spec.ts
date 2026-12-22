import { DEMO_PASSWORD } from "@/prisma/seed-data";
import { expect, signIn, stateOf, test } from "@/tests/e2e/support/test";

test("гость выбирает размер, входит и возвращается к товару, админ подтверждает предзаказ", async ({ page, browser }) => {
  await page.goto("/merch");
  await page.getByRole("link", { name: /Полотенце/ }).first().click();
  await page.getByText("70×140").click();
  await page.getByRole("button", { name: "Оформить предзаказ" }).click();
  await page.locator("main").getByRole("link", { name: "Войти" }).click();
  await page.getByLabel("Email").fill("athlete7@arena-one.local");
  await page.getByLabel("Пароль").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL("/merch/polotence");

  await page.getByRole("button", { name: "Оформить предзаказ" }).click();
  await expect(page.getByText("Выбери размер").last()).toBeVisible();
  await page.getByText("70×140").click();
  await page.getByLabel("Количество").selectOption("2");
  await page.getByRole("button", { name: "Оформить предзаказ" }).click();
  await expect(page.getByText("Предзаказ принят")).toBeVisible();

  const admin = await (await browser.newContext({ storageState: stateOf("admin") })).newPage();
  await admin.goto("/admin/merch?status=NEW&q=Асланов");
  await admin.getByRole("checkbox", { name: "Отметить: Полотенце, Асланов Руслан" }).first().check();
  await admin.getByRole("button", { name: "Проверить список" }).click();
  await expect(admin.getByRole("heading", { level: 1, name: "Подтвердить" })).toBeVisible();
  await expect(admin.getByText("Полотенце, 70×140, 2 шт.")).toBeVisible();
  await admin.getByRole("button", { name: "Подтвердить" }).click();
  await expect(admin).toHaveURL("/admin/merch");
  await expect(admin.getByRole("status").getByText("Предзаказы подтверждены")).toBeVisible();
  await expect(admin.getByRole("listitem").filter({ hasText: "Асланов Руслан" }).first()).toContainText("Подтверждён");
});

test("тренеру предзаказ закрыт", async ({ page }) => {
  await signIn(page, "coach2@arena-one.local");
  await page.goto("/merch/polotence");
  await page.getByText("50×100").click();
  await page.getByRole("button", { name: "Оформить предзаказ" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await expect(page.getByText("Предзаказ принят")).toBeHidden();
});
