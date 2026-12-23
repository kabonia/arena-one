import { expect, stateOf, test } from "@/tests/e2e/support/test";

test("несуществующая страница: 404 и путь дальше", async ({ page }) => {
  expect((await page.goto("/events/net-takogo-sbora"))?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "Мимо татами" })).toBeVisible();
  await page.getByRole("link", { name: "Открыть календарь" }).click();
  await expect(page).toHaveURL("/events");
});

test("нет сети: вместо ошибки браузера своя страница, со связью всё возвращается", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  // Кэш браузера телефон чистит сам, поэтому заглушка держится только на своих файлах
  await (await context.newCDPSession(page)).send("Network.clearBrowserCache");
  await context.setOffline(true);
  await page.goto("/events");
  const title = page.getByRole("heading", { level: 1, name: "Нет сети" });
  await expect(title).toBeVisible();
  await expect(title).toHaveCSS("text-transform", "uppercase");
  await context.setOffline(false);
  await page.goto("/events");
  await expect(page.getByRole("heading", { level: 1, name: "Календарь" })).toBeVisible();
});

test("неверный пароль: сводка без подсказки, что именно не подошло", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("athlete@arena-one.local");
  await page.getByLabel("Пароль").fill("не тот пароль");
  await page.getByRole("button", { name: "Войти" }).click();
  const summary = page.getByRole("alert").filter({ hasText: "Email или пароль не подошли" });
  await expect(summary).toBeFocused();
  await expect(page.getByLabel("Email")).toHaveValue("athlete@arena-one.local");
});

test("черновик заявки можно начать заново", async ({ page }) => {
  await page.goto("/apply/seed-event-6");
  await page.getByLabel("Ваши имя и фамилия").fill("Анна Ветрова");
  await page.reload();
  await expect(page.getByText("Черновик восстановлен")).toBeVisible();
  await expect(page.getByLabel("Ваши имя и фамилия")).toHaveValue("Анна Ветрова");
  await page.getByRole("button", { name: "Начать заново" }).click();
  await expect(page.getByLabel("Ваши имя и фамилия")).toHaveValue("");
  await page.reload();
  await expect(page.getByText("Черновик восстановлен")).toBeHidden();
});

test("ошибка сервера показана у поля, в сводке, и фокус стоит на поле", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("Кто вы").selectOption("Спортсмен");
  await page.getByLabel("Имя").fill("Лев");
  await page.getByLabel("Фамилия").fill("Громов");
  await page.getByLabel("Email").fill("lev@example.test");
  await page.getByLabel("Пароль").fill("коротко");
  await page.getByRole("button", { name: "Создать кабинет" }).click();
  await expect(page.getByLabel("Пароль")).toBeFocused();
  await expect(page.getByLabel("Пароль")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Пароль")).toHaveAccessibleDescription(/10/);
  await expect(page.getByRole("alert").filter({ hasText: "Проверьте поля формы" })).toBeVisible();
  await expect(page.getByLabel("Фамилия")).toHaveValue("Громов");
});

test("фильтры календаря сужают список, живут в адресе и терпят мусор", async ({ page }) => {
  // Сценарии админа рядом публикуют и снимают события, поэтому смотрим на карточки, а не на общее число
  const card = (name: string) => page.getByRole("heading", { name });
  await page.goto("/events");
  await expect(card("Весенний кубок")).toBeVisible();
  await page.getByText("Фильтры").click();
  await page.getByLabel("Город").selectOption("Адлер");
  await page.getByLabel("Что").selectOption("Семинар");
  await page.getByRole("button", { name: "Показать" }).click();
  await expect(page).toHaveURL(/city=/);
  await expect(page.getByRole("status").getByText("Нашли 1 мероприятие")).toBeVisible();
  await expect(card("Семинар по нэ-ваза")).toBeVisible();
  await expect(card("Весенний кубок")).toBeHidden();
  await page.goto("/events?group=НЕТ&page=-5&from=вчера&priceMax=abc");
  await expect(card("Весенний кубок")).toBeVisible();
});

test.describe("кабинет", () => {
  test.use({ storageState: stateOf("athlete") });
  test("к содержанию можно перейти с клавиатуры, фокус виден", async ({ page }) => {
    await page.goto("/cabinet");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "К содержанию" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
  });
});
