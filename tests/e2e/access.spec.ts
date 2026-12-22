import { PAGES } from "@/tests/e2e/support/pages";
import { EMAILS, expect, stateOf, test, type Role } from "@/tests/e2e/support/test";
import { filesIn } from "@/tests/support/files";

const PRIVATE = Object.values(PAGES).filter((page) => page.open);
/** Куда попадёт человек, которому страница закрыта. Неподтверждённый тренер видит только экран ожидания. */
function denied(viewer: Role | "guest", url: string): string {
  if (viewer === "guest") return url === "/onboarding" ? "/login?next=%2Fonboarding" : `/login?next=${encodeURIComponent(url)}`;
  const [, section] = url.split(/[/?]/);
  if (viewer === "newCoach" && (section === "coach" || section === "profile")) return "/onboarding";
  // Знакомство уже пройдено: возвращаем в кабинет
  if (section === "onboarding" && viewer === "athlete") return "/cabinet";
  if (section === "onboarding" && viewer === "coach") return "/coach";
  return "/no-access";
}

test("в списке страниц учтены все маршруты приложения", () => {
  const routes = filesIn("app", /page\.tsx$/).map((file) => file.replace(/^app|\/\([^)]+\)|\/page\.tsx$/g, "") || "/");
  expect(Object.keys(PAGES).sort()).toEqual(routes.sort());
});

for (const viewer of ["guest", ...(Object.keys(EMAILS) as Role[])] as const) {
  test.describe(`доступ: ${viewer}`, () => {
    test.use({ storageState: viewer === "guest" ? undefined : stateOf(viewer) });
    for (const { url, open } of PRIVATE) {
      const allowed = viewer !== "guest" && open!.includes(viewer);
      test(`${url} ${allowed ? "открыта" : "закрыта"}`, async ({ page }) => {
        const response = await page.goto(url);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expect(page).toHaveURL(allowed ? url : denied(viewer, url));
        expect(response?.status()).toBe(200);
      });
    }
  });
}

test.describe("чужие записи", () => {
  test.describe("спортсмен", () => {
    test.use({ storageState: stateOf("athlete") });
    test("чужая оплата не открывается", async ({ page }) => {
      expect((await page.goto("/pay/seed-booking-seed-event-2-02"))?.status()).toBe(404);
    });
    test("чужой аватар с того же сбора виден, прямой запрос заявок закрыт", async ({ page }) => {
      expect((await page.request.get("/api/avatar/seed-athlete-02")).status()).toBe(200);
      expect((await page.request.get("/api/agent/applications")).status()).toBe(401);
    });
  });
  test("гость не видит аватары", async ({ page }) => {
    expect((await page.request.get("/api/avatar/seed-athlete-02")).status()).toBe(401);
  });
});
