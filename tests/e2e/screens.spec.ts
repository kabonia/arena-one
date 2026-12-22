import { PAGES } from "@/tests/e2e/support/pages";
import { checkScreen } from "@/tests/e2e/support/screen";
import { expect, stateOf, test } from "@/tests/e2e/support/test";

test.use({ contextOptions: { reducedMotion: "reduce" } });

for (const [route, { url, open }] of Object.entries(PAGES)) {
  test.describe(route, () => {
    test.use({ storageState: open ? stateOf(open[0]!) : undefined });
    test(`${route}: телефон, планшет, ноутбук`, async ({ page }) => {
      for (const width of [390, 768, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        await page.goto(url);
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        await checkScreen(page, `${url} на ${width}`);
      }
    });
  });
}
