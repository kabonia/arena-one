import { expect, stateOf, test } from "@/tests/e2e/support/test";
import { addDays, isoDay, today } from "@/lib/dates";
import { unique } from "@/tests/support/unique";

test.use({ storageState: stateOf("admin") });

test("мероприятие: черновик не виден, после публикации сразу в календаре, снятое исчезает", async ({ page, browser }) => {
  const title = `Мастер-класс ${unique()}`;
  await page.goto("/admin/events/new");
  await page.getByLabel("Тип").selectOption("Семинар");
  await page.getByLabel("Название").fill(title);
  await page.getByLabel("Город").fill("Сочи");
  await page.getByLabel("Адрес").fill("Зал дзюдо, улица Спортивная, 1");
  await page.getByLabel("Старт").fill(isoDay(addDays(today(), 2)));
  await page.getByLabel("Окончание").fill(isoDay(addDays(today(), 3)));
  await page.getByLabel("Взнос, ₽").fill("4500");
  await page.getByLabel("Мест").fill("24");
  await page.getByLabel("Уровень").fill("от 2 лет занятий");
  await page.getByLabel("Описание").fill("Два дня работы в партере с разбором схваток.");
  await page.getByLabel("Что входит").fill("Четыре тренировки\nРазбор видео");
  await page.getByRole("button", { name: "Создать черновик" }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page.getByText("Черновик, на сайте не видно")).toBeVisible();

  const guest = await (await browser.newContext()).newPage();
  const inCalendar = guest.getByRole("heading", { name: title });
  // Со второго захода страницы идут через service worker: старая копия не должна возвращаться и из него
  await guest.goto("/");
  await guest.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await guest.goto("/events?city=Сочи");
  await expect(inCalendar).toBeHidden();

  await page.getByRole("link", { name: "Опубликовать" }).click();
  await expect(page.getByText("Действие коснётся: 1 запись.")).toBeVisible();
  await expect(page.getByText(title)).toBeVisible();
  await page.getByRole("button", { name: "Опубликовать" }).click();
  await expect(page).toHaveURL("/admin");
  await expect(page.getByRole("status").getByText("Опубликовано, уже в календаре")).toBeVisible();
  await guest.goto("/");
  await expect(inCalendar).toBeVisible();
  await guest.goto("/events?city=Сочи");
  await expect(inCalendar).toBeVisible();
  await inCalendar.click();
  await expect(guest).toHaveURL(/\/events\/[\w-]+$/);
  await expect(guest.getByText("4 500 ₽").filter({ visible: true })).toBeVisible();
  const url = guest.url();

  await page.getByRole("checkbox", { name: `Отметить: ${title}` }).check();
  await page.getByLabel("С отмеченными").selectOption("Снять с публикации");
  await page.getByRole("button", { name: "Проверить список" }).click();
  await page.getByRole("button", { name: "Снять с публикации" }).click();
  await expect(page).toHaveURL("/admin");
  expect((await guest.goto(url))?.status()).toBe(404);
  for (const list of ["/", "/events?city=Сочи"]) {
    await guest.goto(list);
    await expect(inCalendar).toBeHidden();
  }
});
