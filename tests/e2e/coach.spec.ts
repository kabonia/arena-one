import { expect, signIn, stateOf, test } from "@/tests/e2e/support/test";

test.use({ storageState: stateOf("coach") });
const ATHLETE = { id: "seed-athlete-02", name: "Лебедев Арсен", email: "athlete2@arena-one.local" };

test("тренер вносит метрики и выдаёт ачивку, спортсмен их видит", async ({ page, browser }) => {
  await page.goto("/coach");
  await page.getByLabel("Имя или фамилия").fill("Лебедев");
  await page.getByRole("button", { name: "Найти" }).click();
  await page.getByRole("link", { name: /Лебедев Арсен/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: ATHLETE.name })).toBeVisible();

  await page.getByLabel("Вес, кг").fill("40.4");
  await page.getByLabel("Тест на хват, кг").fill("95");
  await page.getByRole("button", { name: "Сохранить метрики" }).click();
  await expect(page.getByText(/Метрики сохранены.*рекорд: тест на хват/)).toBeVisible();
  await expect(page.getByLabel("Вес, кг")).toHaveValue("");
  await expect(page.getByText("40,4 кг").first()).toBeVisible();

  await page.getByLabel("За что награждаем").selectOption({ index: 1 });
  const title = (await page.getByLabel("За что награждаем").locator("option:checked").innerText()).split(":")[0]!;
  await page.getByRole("button", { name: "Выдать ачивку" }).click();
  await expect(page.getByText("Ачивка выдана")).toBeVisible();

  const athlete = await (await browser.newContext()).newPage();
  await signIn(athlete, ATHLETE.email);
  await athlete.goto("/cabinet/achievements");
  await expect(athlete.getByRole("listitem").filter({ has: athlete.getByRole("heading", { name: title }) })).toContainText(/\d{2}\.\d{2}\.\d{4}/);
  await athlete.goto("/cabinet/progress");
  await expect(athlete.getByText("40,4 кг").first()).toBeVisible();
});

test("оценка техники остаётся на экране и в базе", async ({ page }) => {
  await page.goto("/coach/athlete/seed-athlete-03");
  const technique = page.getByRole("group", { name: "Ути-мата" });
  const level = (await technique.getByRole("radio", { name: /^4/ }).isChecked()) ? 5 : 4;
  const saved = page.waitForResponse((response) => response.request().method() === "POST");
  await technique.locator("label").filter({ hasText: `${level}:` }).click();
  await saved;
  await expect(technique.getByRole("radio", { name: new RegExp(`^${level}`) })).toBeChecked();
  await page.reload();
  await expect(technique.getByRole("radio", { name: new RegExp(`^${level}`) })).toBeChecked();
});

test("посещаемость одним касанием, отметка остаётся после перезагрузки", async ({ page }) => {
  await page.goto("/coach/events/seed-event-2");
  const row = page.getByRole("group", { name: "Посещение: Мельник Глеб" });
  await row.getByRole("button", { name: "Был", exact: true }).click();
  await expect(row.getByRole("button", { name: "Был", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/Отмечено 1 из \d+/)).toBeVisible();
  await expect(async () => { await page.reload(); await expect(row.getByRole("button", { name: "Был", exact: true })).toHaveAttribute("aria-pressed", "true", { timeout: 1000 }); }).toPass();
});

test("связь пропала: числа остаются в форме, повтор сохраняет", async ({ page }) => {
  await page.goto("/coach/athlete/seed-athlete-04");
  await page.getByLabel("Учи-коми, повт.").fill("120");
  await page.route("**/coach/athlete/**", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await page.getByRole("button", { name: "Сохранить метрики" }).click();
  await expect(page.getByText("Не сохранилось: нет связи. Числа на месте.")).toBeVisible();
  await expect(page.getByLabel("Учи-коми, повт.")).toHaveValue("120");
  await page.unroute("**/coach/athlete/**");
  await page.getByRole("button", { name: "Повторить" }).click();
  await expect(page.getByText(/Метрики сохранены/)).toBeVisible();
});

test("объявление видно участникам сбора", async ({ page, browser }) => {
  const text = `Завтра сбор в 07:15 у входа, ${Date.now()}`;
  await page.goto("/coach/events/seed-event-2");
  await page.getByLabel("Текст для участников").fill(text);
  await page.getByRole("button", { name: "Опубликовать" }).click();
  await expect(page.getByText(text)).toBeVisible();
  const athlete = await (await browser.newContext({ storageState: stateOf("athlete") })).newPage();
  await athlete.goto("/cabinet");
  await expect(athlete.getByText(text)).toBeVisible();
});
