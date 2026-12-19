import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = path.resolve('docs/screenshots');
const REQUIRED_VIEWS = [
  { id: 'showcase', label: 'Showcase', file: 'm2-protagonist-showcase.png' },
  { id: 'front', label: 'Front', file: 'm2-protagonist-front.png' },
  { id: 'three-quarter', label: 'Three-quarter', file: 'm2-protagonist-three-quarter.png' },
  { id: 'side', label: 'Side', file: 'm2-protagonist-side.png' },
  { id: 'back', label: 'Back', file: 'm2-protagonist-back.png' },
  { id: 'face-detail', label: 'Face detail', file: 'm2-protagonist-face-detail.png' },
] as const;

test('renders the M2 protagonist atelier, all inspection views, and camera controls', async ({ page }) => {
  test.setTimeout(240_000);
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?experience=protagonist');

  const experience = page.getByTestId('protagonist-experience');
  const status = page.getByTestId('renderer-status');
  const metrics = page.getByTestId('protagonist-metrics');
  const canvas = page.locator('canvas.game-canvas');

  await expect(experience).toHaveAttribute('data-phase', 'running', { timeout: 25_000 });
  await expect(status).toContainText('WebGL 2');
  await expect(status).toContainText(/[1-9]\d* fps/, { timeout: 15_000 });
  await expect(status).toContainText(/\d[\d,]* tris/);
  await expect(page.getByTestId('protagonist-panel')).toBeVisible();
  await expect(page.getByTestId('protagonist-status')).toHaveText('ready');
  await expect(page.getByTestId('protagonist-generator')).toHaveText('character.protagonist.mira-sunwake');
  await expect(metrics).toContainText('Triangles');
  await expect(metrics).toContainText('Meshes');
  await expect(metrics).toContainText('Materials');
  await expect(metrics).toContainText('Generation');
  await expect(metrics).toContainText('Bounds');
  await expect(page.getByTestId('active-view-label')).toHaveText('Showcase');
  await expect(experience).toHaveAttribute('data-active-view', 'showcase');

  await expect(canvas).toBeVisible();
  const canvasState = await canvas.evaluate((element: HTMLCanvasElement) => ({
    width: element.width,
    height: element.height,
    webgl2: element.getContext('webgl2') !== null,
  }));
  expect(canvasState.webgl2).toBe(true);
  expect(canvasState.width).toBeGreaterThan(1200);
  expect(canvasState.height).toBeGreaterThan(700);

  for (const view of REQUIRED_VIEWS) {
    await page.getByTestId(`view-${view.id}`).click();
    await expect(experience).toHaveAttribute('data-active-view', view.id);
    await expect(page.getByTestId('active-view-label')).toHaveText(view.label);
    await expect(page.getByTestId(`view-${view.id}`)).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(650);
    const screenshot = await page.screenshot({ path: path.join(SCREENSHOT_DIR, view.file) });
    expect(screenshot.byteLength, `${view.file} screenshot size`).toBeGreaterThan(80_000);
  }

  // Pointer orbit, wheel zoom, and double-click reset operate on the live camera.
  await page.getByTestId('view-showcase').click();
  await expect(experience).toHaveAttribute('data-active-view', 'showcase');
  await page.waitForTimeout(500);
  const beforeOrbit = await canvas.screenshot();
  await page.mouse.move(720, 460);
  await page.mouse.down();
  await page.mouse.move(850, 420, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  const afterOrbit = await canvas.screenshot();
  expect(afterOrbit.equals(beforeOrbit)).toBe(false);

  await page.mouse.wheel(0, -260);
  await page.waitForTimeout(500);
  const afterZoom = await canvas.screenshot();
  expect(afterZoom.equals(afterOrbit)).toBe(false);

  await page.mouse.dblclick(720, 460);
  await page.waitForTimeout(500);
  const afterReset = await canvas.screenshot();
  expect(afterReset.equals(afterZoom)).toBe(false);
  await expect(experience).toHaveAttribute('data-active-view', 'showcase');
  await expect(status).toHaveAttribute('data-phase', 'running');

  // Showcase teardown and re-entry must leave the renderer healthy and M1 intact.
  await page.goto('/?experience=garden');
  await expect(page.getByTestId('garden-experience')).toHaveAttribute('data-phase', 'running', { timeout: 25_000 });
  await expect(page.getByTestId('asset-count')).toHaveText('26');
  await page.goto('/?experience=protagonist');
  await expect(page.getByTestId('protagonist-experience')).toHaveAttribute('data-phase', 'running', { timeout: 25_000 });
  await expect(page.getByTestId('protagonist-status')).toHaveText('ready');
  await expect(page.getByTestId('protagonist-metrics')).toContainText('Triangles');
  expect(errors).toEqual([]);
});
