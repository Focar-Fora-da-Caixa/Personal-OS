import { test as base, expect, type Page } from "@playwright/test";

// Existing feature flows explicitly defer the new welcome prompt. Its complete
// first-use and returning-user behavior is covered in personalization.spec.ts.
export async function deferNickname(page: Page) {
  const later = page.getByRole("button", { name: "Agora não", exact: true });
  await page.addLocatorHandler(later, async () => { await later.click(); });
}
export const test = base.extend({
  page: async ({ page }, run) => {
    await deferNickname(page);
    const listener = (created: Page) => { void deferNickname(created); };
    page.context().on("page", listener);
    await run(page);
    page.context().off("page", listener);
  },
});
export { expect };
