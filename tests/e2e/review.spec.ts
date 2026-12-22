import { apply } from "@/tests/e2e/support/application";
import { letterTo } from "@/tests/e2e/support/mail";
import { expect, stateOf, test } from "@/tests/e2e/support/test";
import { unique } from "@/tests/support/unique";

test.use({ storageState: stateOf("admin") });
const surname = () => `Сверкин${unique().replace(/\d/g, "а").replace(/[a-f]/g, "о")}`;

test("спорная заявка уходит человеку: админ исправляет категорию и подтверждает", async ({ page, request }) => {
  const lastName = surname();
  const { payload, id } = await apply(request, { lastName, weightKg: 80 });
  await expect(async () => { await page.goto(`/admin/review?q=${encodeURIComponent(lastName)}`); await expect(page.getByText("Ждёт решения")).toBeVisible({ timeout: 1000 }); }).toPass({ timeout: 30_000 });
  await page.getByRole("link", { name: lastName }).click();
  await expect(page.getByText(/Вес 80 кг не подходит к категории -66/)).toBeVisible();

  await page.getByLabel("Категория").selectOption("-81");
  await page.getByLabel("Подтвердить").check();
  await page.getByRole("button", { name: "Сохранить решение" }).click();
  // Дальше сразу очередь: решённой заявки в ней больше нет
  await expect(page).toHaveURL("/admin/review");
  await expect(page.getByText("Решение сохранено")).toBeVisible();
  await expect(page.getByRole("link", { name: lastName })).toBeHidden();
  await page.goto(`/admin/review/${id}`);
  await expect(page.getByText("Подтверждена").first()).toBeVisible();
  await expect(page.getByText(/-66.*-81/).first()).toBeVisible();
  await letterTo(payload.submitterEmail, "Место подтверждено");
});

test("отказ без причины не проходит, причина уходит в письме", async ({ page, request }) => {
  const lastName = surname();
  const { payload, id } = await apply(request, { lastName, comment: "Можно приехать на день позже?" });
  await letterTo(payload.submitterEmail, "Заявка на проверке");
  await page.goto(`/admin/review/${id}`);
  await page.getByLabel("Отклонить").check();
  await page.getByRole("button", { name: "Сохранить решение" }).click();
  await expect(page.getByLabel(/Комментарий заявителю/)).toBeFocused();
  await page.getByLabel(/Комментарий заявителю/).fill("Опоздать на сбор нельзя, ждём вас осенью");
  await page.getByRole("button", { name: "Сохранить решение" }).click();
  await expect(page).toHaveURL("/admin/review");
  await page.goto(`/admin/review/${id}`);
  await expect(page.getByText("Отклонена").first()).toBeVisible();
  expect(await letterTo(payload.submitterEmail, "Заявка отклонена")).toContain("Опоздать на сбор нельзя");
});
