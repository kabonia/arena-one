import { expect, signIn, test } from "@/tests/e2e/support/test";

test("спортсмен собирает аватар с клавиатуры и сохраняет", async ({ page }) => {
  await signIn(page, "athlete3@arena-one.local");
  await page.goto("/cabinet/avatar");
  const status = page.locator("main").getByRole("status");

  await page.getByRole("button", { name: "Фон", exact: true }).click();
  const group = page.getByRole("group", { name: "Фон" });
  await expect(group.locator("svg").first()).toBeVisible();
  const chosen = group.getByRole("radio", { checked: true });
  const before = await chosen.getAttribute("value");
  // Стрелками по группе: закрытый предмет остаётся в фокусе и называет условие, открытый надевается
  await chosen.focus();
  for (let i = 0; i < 8 && (await chosen.getAttribute("value")) === before; i++) await page.keyboard.press("ArrowRight");
  const after = await chosen.getAttribute("value");
  expect(after).not.toBe(before);
  await expect(status).toHaveText(/Надето:/);

  await page.getByRole("button", { name: "Сохранить аватар" }).click();
  await expect(page.getByText("Аватар сохранён")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Фон", exact: true }).click();
  await expect(chosen).toHaveAttribute("value", after!);
});

test("закрытый предмет не надевается и говорит, как его открыть", async ({ page }) => {
  await signIn(page, "athlete5@arena-one.local");
  await page.goto("/cabinet/avatar");
  await page.getByRole("button", { name: "Аура", exact: true }).click();
  const locked = page.locator("input[type=radio][aria-disabled=true]").first();
  await expect(locked).toBeAttached();
  await locked.focus();
  await page.keyboard.press("Space");
  await expect(page.locator("main").getByRole("status")).toHaveText(/закрыто\. .+/);
  await expect(locked).not.toBeChecked();
  await expect(locked).toBeFocused();
  await expect(page.getByRole("button", { name: "Сохранить аватар" })).toBeDisabled();
});

test("нет связи: образ остаётся, повтор сохраняет", async ({ page }) => {
  await signIn(page, "athlete6@arena-one.local");
  await page.goto("/cabinet/avatar");
  await page.getByRole("button", { name: "Ткань", exact: true }).click();
  await page.getByRole("group", { name: "Ткань" }).locator("input[type=radio]:not([aria-disabled=true]):not(:checked)").first().focus();
  await page.keyboard.press("Space");
  await page.route("**/cabinet/avatar", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await page.getByRole("button", { name: "Сохранить аватар" }).click();
  await expect(page.getByText("Не сохранилось: нет связи. Образ на месте.")).toBeVisible();
  await page.unroute("**/cabinet/avatar");
  await page.getByRole("button", { name: "Повторить" }).click();
  await expect(page.getByText("Аватар сохранён")).toBeVisible();
});

test("готовый образ: закрытый можно рассмотреть, открытый надевается и виден в кабинете, сборка возвращается", async ({ page }) => {
  await signIn(page, "athlete7@arena-one.local");
  await page.goto("/cabinet/avatar");
  await page.getByRole("button", { name: "Готовые образы" }).click();
  await page.getByRole("button", { name: "Спортсменка", exact: true }).click();
  const group = page.getByRole("group", { name: "Готовый образ" });
  const save = page.getByRole("button", { name: "Сохранить образ" });

  await group.getByRole("radio", { name: /Чемпион/ }).check({ force: true });
  await expect(page.getByRole("img", { name: /Аватар «Чемпион»/ })).toBeVisible();
  await expect(page.locator("main").getByRole("status").filter({ hasText: "закрыто" })).toHaveText("Чемпион: закрыто. Выиграй 10 схваток иппоном");
  await expect(save).toHaveCount(0);

  await group.getByRole("radio", { name: /Старт/ }).check({ force: true });
  await save.click();
  await expect(page.getByText("Аватар сохранён")).toBeVisible();
  await page.goto("/cabinet");
  await expect(page.getByRole("img", { name: /Аватар «Старт»\. Спортсменка/ })).toBeVisible();

  await page.goto("/cabinet/avatar");
  await expect(group.getByRole("radio", { name: /Старт/ })).toBeChecked();
  await page.getByRole("button", { name: "Конструктор" }).click();
  await page.getByRole("button", { name: "Сохранить аватар" }).click();
  await expect(page.getByText("Аватар сохранён")).toBeVisible();
  await page.goto("/cabinet");
  await expect(page.getByRole("img", { name: /Аватар «Старт»/ })).toHaveCount(0);
});
