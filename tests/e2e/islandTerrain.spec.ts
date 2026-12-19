import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = path.resolve('docs/screenshots');

const VIEW_SCREENSHOTS = [
  { id: 'top-down', file: 'm4-island-top-down.png', label: 'Top-down atlas', overlay: true },
  { id: 'coastline', file: 'm4-island-coastline.png', label: 'Coral Coast shoreline', overlay: false },
  { id: 'meadow', file: 'm4-island-meadow.png', label: 'Blossom Meadows', overlay: false },
  { id: 'peaks', file: 'm4-island-peaks-plateau.png', label: 'Cloudberry Peaks', overlay: false },
  { id: 'materials', file: 'm4-island-material-transitions.png', label: 'Material transition', overlay: false },
] as const;

test('renders the M4.1 procedural island, six regions, views, overlay, and deterministic regeneration', async ({ page }) => {
  test.setTimeout(240_000);
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  const experience = page.getByTestId('island-experience');
  const status = page.getByTestId('renderer-status');
  const inspector = page.getByTestId('island-inspector');
  const canvas = page.locator('canvas.game-canvas');

  await expect(experience).toHaveAttribute('data-phase', 'running', { timeout: 30_000 });
  await expect(status).toContainText('WebGL 2');
  await expect(status).toContainText(/[1-9]\d* fps/, { timeout: 20_000 });
  await expect(status).toContainText(/\d[\d,]* tris/);
  await expect(inspector).toBeVisible();
  await expect(page.getByTestId('island-revision')).toHaveText('Build 1');
  await expect(page.getByTestId('island-vertices')).toHaveText('25,921');
  await expect(page.getByTestId('island-triangles')).toHaveText('51,200');
  await expect(page.getByTestId('island-scene-triangles')).toHaveText('76,288');
  await expect(page.getByTestId('island-meshes')).toHaveText('2');
  await expect(page.getByTestId('island-material-families')).toHaveText('7');
  await expect(page.getByTestId('island-generation')).toContainText(/\d+ ms/);
  await expect(page.getByTestId('island-memory')).toContainText('MB');
  await expect(page.getByTestId('island-height')).toContainText('→');
  await expect(page.getByTestId('island-region-count')).toHaveText('6 regions');
  await expect(page.getByTestId('island-active-view')).toHaveText('Elevated three-quarter');
  await expect(experience).toHaveAttribute('data-active-view', 'three-quarter');
  await expect(experience).toHaveAttribute('data-overlay', 'hidden');

  for (const region of [
    'welcome-village',
    'blossom-meadows',
    'whispering-woods',
    'coral-coast',
    'cloudberry-peaks',
    'starlight-gardens',
  ]) {
    await expect(page.getByTestId(`region-${region}`)).toBeVisible();
  }

  await expect(canvas).toBeVisible();
  const canvasState = await canvas.evaluate((element: HTMLCanvasElement) => ({
    width: element.width,
    height: element.height,
    webgl2: element.getContext('webgl2') !== null,
  }));
  expect(canvasState.webgl2).toBe(true);
  expect(canvasState.width).toBeGreaterThan(1200);
  expect(canvasState.height).toBeGreaterThan(700);

  // 1. Complete island from the elevated three-quarter view.
  await page.waitForTimeout(800);
  const threeQuarter = await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'm4-island-three-quarter.png'),
  });
  expect(threeQuarter.byteLength).toBeGreaterThan(80_000);

  // 2-6. Inspection views and development region overlay.
  for (const view of VIEW_SCREENSHOTS) {
    if (view.overlay) {
      await page.getByTestId('island-overlay-toggle').click();
      await expect(page.getByTestId('island-overlay-toggle')).toHaveAttribute('aria-pressed', 'true');
      await expect(experience).toHaveAttribute('data-overlay', 'visible');
    }
    await page.getByTestId(`island-view-${view.id}`).click();
    await expect(experience).toHaveAttribute('data-active-view', view.id);
    await expect(page.getByTestId('island-active-view')).toHaveText(view.label);
    await expect(page.getByTestId(`island-view-${view.id}`)).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(750);
    const screenshot = await page.screenshot({ path: path.join(SCREENSHOT_DIR, view.file) });
    expect(screenshot.byteLength, `${view.file} screenshot size`).toBeGreaterThan(80_000);
    if (view.overlay) {
      await page.getByTestId('island-overlay-toggle').click();
      await expect(page.getByTestId('island-overlay-toggle')).toHaveAttribute('aria-pressed', 'false');
      await expect(experience).toHaveAttribute('data-overlay', 'hidden');
    }
  }

  // Region rows drive their recommended inspection view.
  await page.getByTestId('region-starlight-gardens').click();
  await expect(experience).toHaveAttribute('data-active-view', 'plateau');
  await expect(page.getByTestId('region-starlight-gardens')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('island-view-three-quarter').click();
  await expect(experience).toHaveAttribute('data-active-view', 'three-quarter');

  // Orbit, zoom, and double-click reset operate on the live inspection camera.
  await page.waitForTimeout(550);
  const beforeOrbit = await canvas.screenshot();
  await page.mouse.move(650, 470);
  await page.mouse.down();
  await page.mouse.move(760, 430, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(550);
  const afterOrbit = await canvas.screenshot();
  expect(afterOrbit.equals(beforeOrbit)).toBe(false);

  await page.mouse.wheel(0, -220);
  await page.waitForTimeout(550);
  const afterZoom = await canvas.screenshot();
  expect(afterZoom.equals(afterOrbit)).toBe(false);

  await page.mouse.dblclick(650, 470);
  await page.waitForTimeout(550);
  const afterReset = await canvas.screenshot();
  expect(afterReset.equals(afterZoom)).toBe(false);
  await expect(experience).toHaveAttribute('data-active-view', 'three-quarter');

  // 7. Overall showcase with live statistics visible.
  await page.getByTestId('region-welcome-village').click();
  await page.waitForTimeout(400);
  const showcase = await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'm4-island-showcase.png'),
  });
  expect(showcase.byteLength).toBeGreaterThan(80_000);

  // Deterministic regeneration keeps the same topology and updates the seed/revision.
  await page.getByTestId('island-seed-input').fill('aurora-isle:e2e:second-seed');
  await page.getByTestId('island-regenerate').click();
  await expect(experience).toHaveAttribute('data-revision', '2');
  await expect(page.getByTestId('island-revision')).toHaveText('Build 2');
  await expect(page.getByTestId('island-active-seed')).toHaveText('aurora-isle:e2e:second-seed');
  await expect(page.getByTestId('island-vertices')).toHaveText('25,921');
  await expect(page.getByTestId('island-triangles')).toHaveText('51,200');
  await expect(page.getByTestId('island-generation')).toContainText(/\d+ ms/);
  await expect(status).toHaveAttribute('data-phase', 'running');

  await page.getByTestId('island-seed-input').fill('   ');
  await page.getByTestId('island-regenerate').click();
  await expect(page.getByRole('alert')).toContainText('Enter a seed');
  await expect(experience).toHaveAttribute('data-revision', '2');

  // M0, M1, M2, and M3 remain independently reachable.
  await page.goto('/?experience=prelude');
  await expect(page.getByTestId('renderer-status')).toHaveAttribute('data-phase', 'running', {
    timeout: 25_000,
  });
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Pastel Paradise');
  await page.goto('/?experience=garden');
  await expect(page.getByTestId('garden-experience')).toHaveAttribute('data-phase', 'running', {
    timeout: 25_000,
  });
  await expect(page.getByTestId('asset-count')).toHaveText('26');
  await page.goto('/?experience=protagonist');
  await expect(page.getByTestId('protagonist-experience')).toHaveAttribute('data-phase', 'running', {
    timeout: 25_000,
  });
  await expect(page.getByTestId('protagonist-generator')).toHaveText(
    'character.protagonist.mira-sunwake',
  );
  await page.goto('/?experience=animation');
  await expect(page.getByTestId('animation-experience')).toHaveAttribute('data-phase', 'running', {
    timeout: 25_000,
  });
  await expect(page.getByTestId('animation-status')).toHaveText('ready');

  // Re-entering the default route rebuilds M4.1 cleanly after full teardown.
  await page.goto('/');
  await expect(page.getByTestId('island-experience')).toHaveAttribute('data-phase', 'running', {
    timeout: 30_000,
  });
  await expect(page.getByTestId('island-revision')).toHaveText('Build 1');
  await expect(page.getByTestId('island-region-count')).toHaveText('6 regions');
  expect(errors).toEqual([]);
});
