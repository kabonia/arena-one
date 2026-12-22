import { EMAILS, expect, signIn, stateOf, test, type Role } from "@/tests/e2e/support/test";

const HOME: Record<Role, string> = { admin: "/admin", coach: "/coach", newCoach: "/onboarding", athlete: "/cabinet", parent: "/parent" };

for (const role of Object.keys(EMAILS) as Role[]) {
  test(`вход: ${role}`, async ({ page }) => {
    await signIn(page, EMAILS[role]);
    await expect(page).toHaveURL(HOME[role]);
    await page.context().storageState({ path: stateOf(role) });
  });
}
