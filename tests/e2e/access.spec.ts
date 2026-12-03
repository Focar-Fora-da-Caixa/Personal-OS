import { expect, test } from "@playwright/test";

test("rotas privadas e API bloqueiam acesso anônimo", async ({ page, request }) => {
  for (const route of ["/", "/areas", "/settings"]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Seu espaço começa aqui." })).toBeVisible();
  }
  const response = await request.get("/api/v1/me");
  expect(response.status()).toBe(401);
  expect(response.headers()["cache-control"]).toContain("no-store");
});

test("entrada sem credenciais falha fechada e é responsiva", async ({ page, request }) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Entrar com Google" })).toBeDisabled();
  const auth = await request.post("/api/auth/sign-in/social", { data: { provider: "google" } });
  expect(auth.status()).toBe(503);
  for (const width of [360, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    for (const value of ["Disciplina", "Constância", "Confiança", "Confiabilidade", "Temperança"]) await expect(page.getByText(value, { exact: true })).toBeVisible();
  }
  await page.screenshot({ path: "test-results/login-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 360, height: 900 });
  await page.screenshot({ path: "test-results/login-mobile.png", fullPage: true });
});
