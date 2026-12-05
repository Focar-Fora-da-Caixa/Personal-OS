import { test, expect } from "@playwright/test";

test("app icons: public Apple icon, browser favicon and decoded manifest images", async ({ page, request }) => {
  await page.goto("/login");
  const apple = page.locator('link[rel="apple-touch-icon"]');
  await expect(apple).toHaveAttribute("sizes", "180x180");
  const decode = (src: string) => page.evaluate(async source => {
    const image = new Image(); image.src = source; await image.decode(); return { width: image.naturalWidth, height: image.naturalHeight };
  }, src);
  expect(await decode((await apple.getAttribute("href"))!)).toEqual({ width: 180, height: 180 });
  expect(await decode("/apple-touch-icon.png")).toEqual({ width: 180, height: 180 });
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "Personal OS");
  const manifestResponse = await request.get("/manifest.webmanifest"); expect(manifestResponse.status()).toBe(200);
  const manifest = await manifestResponse.json(); expect(manifest.name).toBe("Personal OS"); expect(manifest.start_url).toBe("/");
  for (const size of [192, 512]) {
    const icon = manifest.icons.find((entry: { sizes: string; purpose: string }) => entry.sizes === `${size}x${size}` && entry.purpose === "any");
    expect(icon).toBeTruthy(); expect(await decode(icon.src)).toEqual({ width: size, height: size });
  }
  const favicon = await request.get("/favicon.ico"); expect(favicon.status()).toBe(200);
  expect((await favicon.body()).readUInt16LE(2)).toBe(1);
});
