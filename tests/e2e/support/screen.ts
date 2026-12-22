import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect } from "@/tests/e2e/support/test";

/** Экран в порядке: ничего не вылезло вбок, нет нарушений WCAG 2.2 A и AA, заголовки идут по порядку. */
export async function checkScreen(page: Page, where = page.url()) {
  await expect(page.locator(".skeleton, .animate-pulse"), `загрузка закончилась: ${where}`).toHaveCount(0);
  await expect(page, `заголовок вкладки: ${where}`).toHaveTitle(/Arena One/);
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(extra, `горизонтальная прокрутка: ${where}`).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page })
    .options({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, rules: { "heading-order": { enabled: true } } }).analyze();
  expect(violations.flatMap((v) => v.nodes.map((node) => `${v.id}: ${node.target.join(" ")}. ${node.failureSummary}`)), `доступность: ${where}`).toEqual([]);
}
