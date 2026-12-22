import { letterTo, linkIn } from "@/tests/e2e/support/mail";
import { checkScreen } from "@/tests/e2e/support/screen";
import { expect, signIn, stateOf, test } from "@/tests/e2e/support/test";
import { isoDay } from "@/lib/dates";
import { birthFor } from "@/tests/support/birth";
import { unique, uniquePhone } from "@/tests/support/unique";

const PASSWORD = "Крепкий-Пояс-27";

test("гость подаёт заявку, агент подтверждает, спортсмен входит по приглашению", async ({ page, browser }) => {
  const key = unique();
  const [parent, athlete] = [`parent-${key}@example.test`, `athlete-${key}@example.test`];
  const lastName = `Ветров${key.replace(/\d/g, "а").replace(/[a-f]/g, "о")}`;

  await page.goto("/");
  await page.getByRole("link", { name: "Записаться на сбор" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Летний сбор" })).toBeVisible();

  // Пустой шаг дальше не пускает: сводка сверху, сообщения у полей, фокус на первом из них
  const summary = page.getByRole("alert").filter({ hasText: "Проверьте поля" });
  await page.getByRole("button", { name: "Дальше" }).click();
  await expect(page.getByLabel("Вы кто?")).toBeFocused();
  await expect(page.getByLabel("Вы кто?")).toHaveAccessibleDescription(/\S/);
  await expect(summary.getByRole("listitem")).toHaveCount(4);
  await checkScreen(page, "шаг 1 с ошибками");

  await page.getByLabel("Вы кто?").selectOption("Родитель");
  await page.getByLabel("Ваши имя и фамилия").fill("Анна Ветрова");
  await page.getByLabel("Телефон").fill(uniquePhone());
  await page.getByLabel("Email", { exact: true }).fill(parent);
  await page.getByRole("button", { name: "Дальше" }).click();
  await expect(summary).toBeHidden();

  await page.getByLabel("Фамилия").fill(lastName);
  await page.getByLabel("Имя", { exact: true }).fill("Артём");
  await page.getByLabel("Дата рождения").fill(isoDay(birthFor(15)));
  await page.getByLabel("Пол", { exact: true }).selectOption("Мужской");
  await page.getByLabel("Город").fill("Сочи");
  await page.getByLabel("Email спортсмена").fill(athlete);
  await checkScreen(page, "шаг 2");
  await page.getByRole("button", { name: "Дальше" }).click();

  // Категория подсказывается по весу. Черновик переживает перезагрузку
  await page.getByLabel("Вес, кг").fill("64");
  await expect(page.getByLabel("Категория")).toHaveValue("-66");
  await page.reload();
  await expect(page.getByLabel("Вес, кг")).toHaveValue("64");
  await page.getByLabel("Разряд").selectOption("II");
  await page.getByLabel("Лет в дзюдо").fill("5");
  await page.getByLabel("Клуб или школа").fill("СШОР по дзюдо");
  await checkScreen(page, "шаг 3");
  await page.getByRole("button", { name: "Дальше" }).click();

  await page.getByLabel("Экстренный контакт").fill("Ветров Сергей");
  await page.getByLabel("Телефон контакта").fill(uniquePhone());
  await page.getByLabel("Я родитель или законный представитель и согласен на участие").check();
  await page.getByLabel("Согласен на обработку данных").check();
  await checkScreen(page, "шаг 4");
  await page.getByRole("button", { name: "Отправить заявку" }).click();
  await expect(page.getByRole("heading", { name: "Заявка у нас" })).toBeFocused();
  await checkScreen(page, "заявка принята");

  expect(await letterTo(parent, "Место подтверждено")).toContain("Летний сбор");
  await page.goto(linkIn(await letterTo(athlete, "Приглашение в Arena One")));
  await page.getByLabel("Пароль", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Пароль ещё раз").fill(PASSWORD);
  await page.getByRole("button", { name: "Сохранить и войти" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Артём, в бой" })).toBeVisible();
  await expect(page.getByText("Летний сбор").first()).toBeVisible();

  const admin = await (await browser.newContext({ storageState: stateOf("admin") })).newPage();
  await admin.goto(`/admin/review?tab=done&q=${encodeURIComponent(lastName)}`);
  await expect(admin.getByRole("listitem").filter({ hasText: lastName })).toContainText("Подтверждена");

  // Приглашение одноразовое, второй вход уже по паролю
  await page.context().clearCookies();
  await page.goto(linkIn(await letterTo(athlete, "Приглашение в Arena One")));
  await expect(page.getByText("Ссылка не работает")).toBeVisible();
  await signIn(page, athlete, PASSWORD);
  await expect(page).toHaveURL("/cabinet");
});
