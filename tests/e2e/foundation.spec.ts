import { expect, test } from '@playwright/test';

test('boots the WebGL foundation preview and responds to resize', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/?experience=prelude');
  const status = page.getByTestId('renderer-status');
  await expect(status).toHaveAttribute('data-phase', 'running', { timeout: 15_000 });
  await expect(status).toContainText('WebGL 2');
  await expect(status).toContainText(/\d[\d,]* tris/);
  await expect(status).toContainText(/[1-9]\d* fps/, { timeout: 10_000 });

  const canvas = page.locator('canvas.game-canvas');
  await expect(canvas).toBeVisible();
  const initialBox = await canvas.boundingBox();
  expect(initialBox?.width ?? 0).toBeGreaterThan(800);
  expect(initialBox?.height ?? 0).toBeGreaterThan(500);
  const dimensions = await canvas.evaluate((element: HTMLCanvasElement) => ({
    width: element.width,
    height: element.height,
    hasContext: element.getContext('webgl2') !== null,
  }));
  expect(dimensions.hasContext).toBe(true);
  expect(dimensions.width).toBeGreaterThan(0);
  expect(dimensions.height).toBeGreaterThan(0);
  await page.screenshot({ path: 'test-results/foundation-render.png' });

  await page.setViewportSize({ width: 1024, height: 640 });
  await expect
    .poll(async () => Math.round((await canvas.boundingBox())?.width ?? 0), { timeout: 5_000 })
    .toBe(1024);
  await expect
    .poll(async () => Math.round((await canvas.boundingBox())?.height ?? 0), { timeout: 5_000 })
    .toBe(640);

  expect(errors).toEqual([]);
});
