import { test, expect } from "@playwright/test";

test("app icons: public Apple icon, browser favicon and decoded manifest images", async ({ page, request }) => {
  const alias = await request.get("/goals?historyPage=2&from=widget", { headers: { host: "www.pepuos.com" }, maxRedirects: 0 });
  expect(alias.status()).toBe(308);
  expect(alias.headers()["location"]).toBe("https://pepuos.com/goals?historyPage=2&from=widget");
  const canonical = await request.get("/login", { headers: { host: "pepuos.com" }, maxRedirects: 0 });
  expect(canonical.status()).toBe(200);
  expect(canonical.headers()["location"]).toBeUndefined();
  await page.goto("/login");
  await expect(page).toHaveTitle("Entrar · Pepu OS");
  await expect(page.locator(".brand")).toContainText("Pepu OS");
  await expect(page.getByRole("heading", { name: "Entrar no Pepu OS", exact: true })).toBeVisible();
  const apple = page.locator('link[rel="apple-touch-icon"]');
  await expect(apple).toHaveAttribute("sizes", "180x180");
  const decode = (src: string) => page.evaluate(async source => {
    const image = new Image(); image.src = source; await image.decode(); return { width: image.naturalWidth, height: image.naturalHeight };
  }, src);
  expect(await decode((await apple.getAttribute("href"))!)).toEqual({ width: 180, height: 180 });
  expect(await decode("/apple-touch-icon.png")).toEqual({ width: 180, height: 180 });
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "Pepu OS");
  const manifestResponse = await request.get("/manifest.webmanifest"); expect(manifestResponse.status()).toBe(200);
  const manifest = await manifestResponse.json(); expect(manifest.name).toBe("Pepu OS"); expect(manifest.short_name).toBe("Pepu OS"); expect(manifest.id).toBe("/"); expect(manifest.scope).toBe("/"); expect(manifest.start_url).toBe("/");
  for (const size of [192, 512]) {
    const icon = manifest.icons.find((entry: { sizes: string; purpose: string }) => entry.sizes === `${size}x${size}` && entry.purpose === "any");
    expect(icon).toBeTruthy(); expect(await decode(icon.src)).toEqual({ width: size, height: size });
  }
  const favicon = await request.get("/favicon.ico"); expect(favicon.status()).toBe(200);
  expect((await favicon.body()).readUInt16LE(2)).toBe(1);
  await page.goto("/privacy");
  await expect(page.locator(".brand")).toContainText("Pepu OS");
  await expect(page.locator("main")).not.toContainText("Personal OS");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});
