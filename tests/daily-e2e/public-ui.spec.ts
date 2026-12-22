import { test, expect } from "@playwright/test";

test("public pages use shared actions without overflow and preserve entry links", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["/login", "/privacy", "/conheca"]) {
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}px ${route}`).toBeLessThanOrEqual(1);
      await page.screenshot({ path: info.outputPath(`${width}-${route.slice(1)}.png`), fullPage: true });
    }
    const start = page.getByRole("link", { name: "Começar agora", exact: true }).first();
    await expect(start).toHaveClass(/action-link-primary/);
    await expect(start).toHaveAttribute("href", "/login");
    await page.getByRole("link", { name: "Conheça o app", exact: true }).click();
    await expect(page).toHaveURL(/#como-funciona$/);
    await start.click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole("link", { name: "Como cuidamos dos seus dados", exact: true }).click();
    await expect(page).toHaveURL(/\/privacy$/);
  }
});
