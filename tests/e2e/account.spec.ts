import { isoDay } from "@/lib/dates";
import { letterTo, linkIn } from "@/tests/e2e/support/mail";
import { checkScreen } from "@/tests/e2e/support/screen";
import { expect, signIn, stateOf, test } from "@/tests/e2e/support/test";
import { birthFor } from "@/tests/support/birth";
import { unique } from "@/tests/support/unique";
import type { Page } from "@playwright/test";

const PASSWORD = "Крепкий-Пояс-27";

async function register(page: Page, role: "Спортсмен" | "Тренер", firstName: string, lastName: string, email: string) {
  await page.goto("/register");
  await page.getByLabel("Кто вы").selectOption(role);
  await page.getByLabel("Имя").fill(firstName);
  await page.getByLabel("Фамилия").fill(lastName);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Пароль").fill(PASSWORD);
  await page.getByRole("button", { name: "Создать кабинет" }).click();
  await expect(page).toHaveURL("/onboarding");
}

test("спортсмен регистрируется, проходит знакомство и приглашает родителя", async ({ page, browser }) => {
  const key = unique();
  await register(page, "Спортсмен", "Лев", "Громов", `lev-${key}@example.test`);

  await expect(page.getByRole("heading", { level: 1, name: "О тебе" })).toBeVisible();
  await page.getByLabel("Дата рождения").fill(isoDay(birthFor(10)));
  await page.getByLabel("Пол").selectOption("Мужской");
  await page.getByLabel("Город").fill("Сочи");
  await page.getByRole("button", { name: "Дальше" }).click();
  await page.getByLabel("Вес, кг").fill("50");
  await page.getByLabel("Разряд").selectOption("III");
  await page.getByLabel("Сколько лет в дзюдо").fill("4");
  await page.getByLabel("Клуб или школа").fill("СШОР по дзюдо");
  await page.getByRole("button", { name: "Дальше" }).click();
  await page.getByLabel("Кому звонить в экстренном случае").fill("Громова Мария");
  await page.getByLabel("Телефон").fill("+7 900 555-77-11");
  await page.getByLabel("Имя и фамилия родителя").fill("Громова Мария");
  await page.getByLabel("Родитель согласен на обработку моих данных").check();
  await page.getByRole("button", { name: "Дальше" }).click();
  await page.getByRole("button", { name: "Открыть кабинет" }).click();

  // Десять лет: сервер не пускает, форма возвращает на шаг с датой, остальные ответы на месте
  await expect(page.getByRole("heading", { level: 1, name: "О тебе" })).toBeVisible();
  await expect(page.getByLabel("Дата рождения")).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel("Дата рождения").fill(isoDay(birthFor(14)));
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Дальше" }).click();
  await page.getByText("Кость", { exact: true }).click();
  await checkScreen(page, "выбор аватара");
  await page.getByRole("button", { name: "Открыть кабинет" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Лев, в бой" })).toBeVisible();

  // У новичка ещё ничего нет: экраны не пустуют и не разваливаются
  for (const url of ["/cabinet", "/cabinet/progress", "/cabinet/achievements", "/cabinet/leaderboard", "/cabinet/avatar", "/profile"]) {
    await page.goto(url);
    await checkScreen(page);
  }
  await page.getByLabel("Имя родителя").fill("Мария");
  await page.getByLabel("Фамилия родителя").fill("Громова");
  await page.getByLabel("Email родителя").fill(`mama-${key}@example.test`);
  await page.getByRole("button", { name: "Пригласить родителя" }).click();
  await expect(page.getByRole("status").getByText("Приглашение отправлено")).toBeVisible();

  const parent = await (await browser.newContext()).newPage();
  await parent.goto(linkIn(await letterTo(`mama-${key}@example.test`, "Приглашение в Arena One")));
  await parent.getByLabel("Пароль", { exact: true }).fill(PASSWORD);
  await parent.getByLabel("Пароль ещё раз").fill(PASSWORD);
  await parent.getByRole("button", { name: "Сохранить и войти" }).click();
  await expect(parent).toHaveURL("/parent");
  await expect(parent.getByRole("heading", { level: 1, name: "Громов Лев" })).toBeVisible();
  await checkScreen(parent);
});

test("тренер ждёт проверки, админ открывает кабинет, приходит письмо", async ({ page, browser }) => {
  const [key, lastName] = [unique(), "Проверкин"];
  const email = `coach-${key}@example.test`;
  await register(page, "Тренер", "Олег", lastName, email);
  await checkScreen(page);
  await page.getByLabel("Коротко о себе").fill("Мастер спорта, двенадцать лет тренирую подростков.");
  await page.getByLabel("Дисциплины").fill("тачи-ваза, ОФП");
  await page.getByLabel("Города").fill("Сочи, Адлер");
  await page.getByRole("button", { name: "Отправить анкету" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Анкета на проверке" })).toBeVisible();
  await page.goto("/coach");
  await expect(page).toHaveURL("/onboarding");

  const admin = await (await browser.newContext({ storageState: stateOf("admin") })).newPage();
  await admin.goto(`/admin/users?q=${email}`);
  await admin.getByRole("link", { name: `${lastName} Олег` }).click();
  await admin.getByRole("button", { name: "Подтвердить тренера" }).click();
  await expect(admin.getByText("Тренер подтверждён")).toBeVisible();
  await letterTo(email, "Кабинет тренера открыт");

  // Права выросли: старый вход закрыт, нужен новый
  await page.goto("/coach");
  await expect(page).toHaveURL(/\/login/);
  await signIn(page, email, PASSWORD);
  await expect(page).toHaveURL("/coach");
  await checkScreen(page);
});

test("новый пароль по письму закрывает прежние входы", async ({ page, browser }) => {
  const email = `reset-${unique()}@example.test`;
  const old = await (await browser.newContext()).newPage();
  await register(old, "Спортсмен", "Лев", "Громов", email);
  await page.goto("/login");
  await page.getByRole("link", { name: /Забыли пароль/ }).click();
  await expect(page).toHaveURL("/forgot");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Прислать ссылку" }).click();
  await expect(page).toHaveURL("/forgot?sent=1");
  const link = linkIn(await letterTo(email, "Новый пароль в Arena One"));
  await page.goto(link);
  await page.getByLabel("Пароль", { exact: true }).fill("password123");
  await page.getByLabel("Пароль ещё раз").fill("password123");
  await page.getByRole("button", { name: "Сохранить и войти" }).click();
  await expect(page.getByLabel("Пароль", { exact: true })).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel("Пароль", { exact: true }).fill("Новый-Пояс-28");
  await page.getByLabel("Пароль ещё раз").fill("Новый-Пояс-28");
  await page.getByRole("button", { name: "Сохранить и войти" }).click();
  await expect(page).toHaveURL("/onboarding");

  await old.goto("/profile");
  await expect(old).toHaveURL(/\/login/);
  await page.goto(link);
  await expect(page.getByText("Ссылка не работает")).toBeVisible();
});

test("выход на всех устройствах закрывает и второй телефон", async ({ page, browser }) => {
  const email = "athlete9@arena-one.local";
  const second = await (await browser.newContext()).newPage();
  await signIn(second, email);
  await signIn(page, email);
  await page.goto("/profile");
  await page.getByRole("button", { name: "Выйти на всех устройствах" }).click();
  await expect(page).toHaveURL("/login");
  for (const device of [page, second]) {
    await device.goto("/cabinet");
    await expect(device).toHaveURL(/\/login\?next=/);
  }
});
