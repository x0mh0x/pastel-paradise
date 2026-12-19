import { expect, test } from '@playwright/test';

const INITIAL_SEED = 'pastel-paradise:m1:garden-01';

test('renders, inspects, regenerates, and resizes the M1 validation garden', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?experience=garden');

  const experience = page.getByTestId('garden-experience');
  const status = page.getByTestId('renderer-status');
  const inspector = page.getByTestId('garden-inspector');
  const canvas = page.locator('canvas.game-canvas');

  await expect(experience).toHaveAttribute('data-phase', 'running', { timeout: 20_000 });
  await expect(status).toContainText('WebGL 2');
  await expect(status).toContainText(/[1-9]\d* fps/, { timeout: 15_000 });
  await expect(status).toContainText(/\d[\d,]* tris/);
  await expect(inspector).toBeVisible();
  await expect(page.getByTestId('asset-count')).toHaveText('26');
  await expect(page.getByTestId('active-seed')).toHaveText(INITIAL_SEED);
  await expect(experience).toHaveAttribute('data-revision', '1');

  const rows = page.locator('.asset-row');
  await expect(rows).toHaveCount(26);
  const initialStatuses = await rows.evaluateAll((elements) =>
    elements.map((element) => element.getAttribute('data-status')),
  );
  expect(new Set(initialStatuses)).toEqual(new Set(['ready']));

  await expect(canvas).toBeVisible();
  const canvasState = await canvas.evaluate((element: HTMLCanvasElement) => ({
    width: element.width,
    height: element.height,
    webgl2: element.getContext('webgl2') !== null,
  }));
  expect(canvasState.webgl2).toBe(true);
  expect(canvasState.width).toBeGreaterThan(1200);
  expect(canvasState.height).toBeGreaterThan(700);

  const overview = await page.screenshot({ path: 'test-results/m1-garden-overview.png' });
  expect(overview.byteLength).toBeGreaterThan(100_000);

  // Inspect a generated building and verify developer metadata is surfaced.
  await page.getByTestId('asset-row-garden-greenhouse').click();
  const detail = page.getByTestId('asset-detail');
  await expect(detail).toHaveAttribute('data-asset-id', 'garden-greenhouse');
  await expect(detail).toContainText('Dewglass Greenhouse');
  await expect(detail).toContainText('building.garden-greenhouse');
  await expect(detail).toContainText('Local bounds');
  await expect(page.getByTestId('asset-status')).toHaveText('ready');
  await expect(detail).toContainText('Materials');
  await expect(detail).toContainText('Geometries');
  const detailShot = await page.screenshot({ path: 'test-results/m1-garden-greenhouse-detail.png' });
  expect(detailShot.byteLength).toBeGreaterThan(100_000);

  // Regenerate the full garden deterministically from a user-supplied seed.
  const seedInput = page.getByTestId('seed-input');
  await seedInput.fill('m1-validation-seed');
  await page.getByTestId('regenerate-button').click();
  await expect(page.getByTestId('active-seed')).toHaveText('m1-validation-seed');
  await expect(experience).toHaveAttribute('data-revision', '2');
  await expect(page.getByTestId('selected-asset-seed')).toHaveText('m1-validation-seed:garden-greenhouse');
  await expect(page.getByTestId('asset-count')).toHaveText('26');
  await expect(status).toHaveAttribute('data-phase', 'running');
  await expect(status).toContainText(/[1-9]\d* fps/, { timeout: 15_000 });
  const regeneratedStatuses = await rows.evaluateAll((elements) =>
    elements.map((element) => element.getAttribute('data-status')),
  );
  expect(new Set(regeneratedStatuses)).toEqual(new Set(['ready']));
  const regeneratedShot = await page.screenshot({ path: 'test-results/m1-garden-regenerated.png' });
  expect(regeneratedShot.byteLength).toBeGreaterThan(100_000);

  // Invalid input is rejected without destroying the current generation.
  await seedInput.fill('   ');
  await page.getByTestId('regenerate-button').click();
  await expect(page.locator('.seed-console__error')).toContainText('Enter a seed');
  await expect(page.getByTestId('active-seed')).toHaveText('m1-validation-seed');
  await expect(experience).toHaveAttribute('data-revision', '2');

  // A second regeneration path uses a generated random-looking seed.
  await page.getByTestId('surprise-button').click();
  await expect(experience).toHaveAttribute('data-revision', '3');
  await expect(page.getByTestId('active-seed')).toContainText(/^garden-[a-z0-9]+$/);
  await expect(page.getByTestId('asset-count')).toHaveText('26');
  await expect(status).toHaveAttribute('data-phase', 'running');

  // Resize handling remains intact after repeated resource regeneration.
  await page.setViewportSize({ width: 1180, height: 760 });
  await expect
    .poll(async () => Math.round((await canvas.boundingBox())?.width ?? 0), { timeout: 5_000 })
    .toBe(1180);
  await expect
    .poll(async () => Math.round((await canvas.boundingBox())?.height ?? 0), { timeout: 5_000 })
    .toBe(760);
  await expect(status).toHaveAttribute('data-phase', 'running');
  await expect(canvas).toBeVisible();
  expect(errors).toEqual([]);
});
