import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = path.resolve('docs/screenshots');

const REGION_SCREENSHOTS = [
  {
    region: 'welcome-village',
    view: 'village',
    label: 'Welcome Village',
    file: 'm4-2-welcome-village.png',
  },
  {
    region: 'blossom-meadows',
    view: 'meadow',
    label: 'Blossom Meadows',
    file: 'm4-2-blossom-meadows.png',
  },
  {
    region: 'whispering-woods',
    view: 'woods',
    label: 'Whispering Woods',
    file: 'm4-2-whispering-woods.png',
  },
  {
    region: 'coral-coast',
    view: 'coastline',
    label: 'Coral Coast shoreline',
    file: 'm4-2-coral-coast.png',
  },
  {
    region: 'cloudberry-peaks',
    view: 'peaks',
    label: 'Cloudberry Peaks',
    file: 'm4-2-cloudberry-peaks.png',
  },
  {
    region: 'starlight-gardens',
    view: 'plateau',
    label: 'Starlight plateau',
    file: 'm4-2-starlight-gardens.png',
  },
] as const;

test('renders the M4.2 dressed island with biome visibility, density, regions, and seed controls', async ({ page }) => {
  test.setTimeout(300_000);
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
  const panel = page.getByTestId('island-inspector');
  const biomePanel = page.getByTestId('biome-panel');
  const canvas = page.locator('canvas.game-canvas');

  await expect(experience).toHaveAttribute('data-phase', 'running', { timeout: 40_000 });
  await expect(status).toContainText('WebGL 2');
  await expect(status).toContainText(/[1-9]\d* fps/, { timeout: 25_000 });
  await expect(status).toContainText(/\d[\d,]* tris/);
  await expect(biomePanel).toBeVisible();
  await expect(page.getByTestId('biome-density-label')).toHaveText('Balanced');
  await expect(page.getByTestId('biome-instances')).toHaveText('235');
  await expect(page.getByTestId('biome-triangles')).toHaveText('275,984');
  await expect(page.getByTestId('biome-draw-calls')).toHaveText('82');
  await expect(page.getByTestId('biome-geometries')).toHaveText('82');
  await expect(page.getByTestId('biome-materials')).toHaveText('72');
  await expect(page.getByTestId('biome-generation')).toContainText(/\d+ ms/);
  await expect(page.getByTestId('biome-memory')).toContainText('MB');
  await expect(page.getByTestId('biome-split')).toHaveText('182 / 53');
  await expect(page.getByTestId('island-region-count')).toHaveText('6 regions');
  await expect(experience).toHaveAttribute('data-biome-visible', 'true');
  await expect(experience).toHaveAttribute('data-vegetation-visible', 'true');
  await expect(experience).toHaveAttribute('data-decoration-visible', 'true');
  await expect(experience).toHaveAttribute('data-biome-density', 'balanced');
  await expect(experience).toHaveAttribute('data-active-view', 'three-quarter');

  await expect(canvas).toBeVisible();
  const canvasState = await canvas.evaluate((element: HTMLCanvasElement) => ({
    width: element.width,
    height: element.height,
    webgl2: element.getContext('webgl2') !== null,
  }));
  expect(canvasState.webgl2).toBe(true);
  expect(canvasState.width).toBeGreaterThan(1200);
  expect(canvasState.height).toBeGreaterThan(700);

  // 1. Dressed island overview with environment telemetry.
  await panel.evaluate((element: HTMLElement) => element.scrollTo({ top: 0 }));
  await page.waitForTimeout(900);
  const overview = await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'm4-2-island-overview.png'),
    timeout: 90_000,
  });
  expect(overview.byteLength).toBeGreaterThan(90_000);

  // Biome visibility controls must update both the scene and UI state.
  const beforeBiomeToggle = await canvas.screenshot({ timeout: 90_000 });
  await page.getByTestId('biome-toggle-visibility').click();
  await expect(page.getByTestId('biome-toggle-visibility')).toHaveAttribute('aria-pressed', 'false');
  await expect(experience).toHaveAttribute('data-biome-visible', 'false');
  await page.waitForTimeout(350);
  const afterBiomeToggle = await canvas.screenshot({ timeout: 90_000 });
  expect(afterBiomeToggle.equals(beforeBiomeToggle)).toBe(false);
  await page.getByTestId('biome-toggle-visibility').click();
  await expect(page.getByTestId('biome-toggle-visibility')).toHaveAttribute('aria-pressed', 'true');
  await expect(experience).toHaveAttribute('data-biome-visible', 'true');

  await page.getByTestId('biome-toggle-vegetation').click();
  await expect(page.getByTestId('biome-toggle-vegetation')).toHaveAttribute('aria-pressed', 'false');
  await expect(experience).toHaveAttribute('data-vegetation-visible', 'false');
  await page.getByTestId('biome-toggle-vegetation').click();
  await expect(page.getByTestId('biome-toggle-vegetation')).toHaveAttribute('aria-pressed', 'true');
  await expect(experience).toHaveAttribute('data-vegetation-visible', 'true');

  await page.getByTestId('biome-toggle-decoration').click();
  await expect(page.getByTestId('biome-toggle-decoration')).toHaveAttribute('aria-pressed', 'false');
  await expect(experience).toHaveAttribute('data-decoration-visible', 'false');
  await page.getByTestId('biome-toggle-decoration').click();
  await expect(page.getByTestId('biome-toggle-decoration')).toHaveAttribute('aria-pressed', 'true');
  await expect(experience).toHaveAttribute('data-decoration-visible', 'true');

  // Density presets rebuild only the dressing layer with deterministic counts.
  await page.getByTestId('biome-density-light').click();
  await expect(experience).toHaveAttribute('data-biome-density', 'light');
  await expect(page.getByTestId('biome-density-label')).toHaveText('Light');
  await expect(status).toHaveAttribute('data-phase', 'running');
  const lightInstances = Number(await page.getByTestId('biome-instances').innerText());
  expect(lightInstances).toBeGreaterThan(100);
  expect(lightInstances).toBeLessThan(235);

  await page.getByTestId('biome-density-lush').click();
  await expect(experience).toHaveAttribute('data-biome-density', 'lush');
  await expect(page.getByTestId('biome-density-label')).toHaveText('Lush');
  const lushInstances = Number(await page.getByTestId('biome-instances').innerText());
  expect(lushInstances).toBeGreaterThan(lightInstances);

  await page.getByTestId('biome-density-balanced').click();
  await expect(experience).toHaveAttribute('data-biome-density', 'balanced');
  await expect(page.getByTestId('biome-instances')).toHaveText('235');
  await expect(page.getByTestId('biome-triangles')).toHaveText('275,984');

  // 2-7. Region selection drives each authored biome inspection view.
  for (const capture of REGION_SCREENSHOTS) {
    await page.getByTestId(`region-${capture.region}`).click();
    await expect(experience).toHaveAttribute('data-active-view', capture.view);
    await expect(page.getByTestId('island-active-view')).toHaveText(capture.label);
    await expect(page.getByTestId(`region-${capture.region}`)).toHaveAttribute('aria-pressed', 'true');
    await panel.evaluate((element: HTMLElement) => element.scrollTo({ top: 0 }));
    await page.waitForTimeout(800);
    const screenshot = await page.screenshot({
      path: path.join(SCREENSHOT_DIR, capture.file),
      timeout: 90_000,
    });
    expect(screenshot.byteLength, `${capture.file} screenshot size`).toBeGreaterThan(90_000);
  }

  // 8. Ground-level vegetation detail.
  await page.getByTestId('island-view-detail').click();
  await expect(experience).toHaveAttribute('data-active-view', 'detail');
  await expect(page.getByTestId('island-active-view')).toHaveText('Vegetation detail');
  await panel.evaluate((element: HTMLElement) => element.scrollTo({ top: 0 }));
  await page.waitForTimeout(800);
  const detail = await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'm4-2-vegetation-detail.png'),
    timeout: 90_000,
  });
  expect(detail.byteLength).toBeGreaterThan(90_000);

  // Region overlay continues to work alongside biome dressing.
  await page.getByTestId('island-overlay-toggle').click();
  await expect(page.getByTestId('island-overlay-toggle')).toHaveAttribute('aria-pressed', 'true');
  await expect(experience).toHaveAttribute('data-overlay', 'visible');
  await page.getByTestId('island-view-top-down').click();
  await expect(experience).toHaveAttribute('data-active-view', 'top-down');
  await page.waitForTimeout(550);
  await page.getByTestId('island-overlay-toggle').click();
  await expect(experience).toHaveAttribute('data-overlay', 'hidden');

  // Deterministic seed regeneration rebuilds terrain and biome dressing.
  await page.getByTestId('island-seed-input').fill('aurora-isle:m4.2:e2e:second-seed');
  await page.getByTestId('island-regenerate').click();
  await expect(experience).toHaveAttribute('data-revision', '2');
  await expect(page.getByTestId('island-revision')).toHaveText('Build 2');
  await expect(page.getByTestId('island-active-seed')).toHaveText('aurora-isle:m4.2:e2e:second-seed');
  await expect(page.getByTestId('biome-density-label')).toHaveText('Balanced');
  const regeneratedInstances = Number(await page.getByTestId('biome-instances').innerText());
  expect(regeneratedInstances).toBeGreaterThan(150);
  await expect(page.getByTestId('biome-generation')).toContainText(/\d+ ms/);
  await expect(status).toHaveAttribute('data-phase', 'running');

  await page.getByTestId('island-seed-input').fill('   ');
  await page.getByTestId('island-regenerate').click();
  await expect(page.getByRole('alert')).toContainText('Enter a seed');
  await expect(experience).toHaveAttribute('data-revision', '2');

  // Existing M0-M3 routes remain functional.
  await page.goto('/?experience=prelude');
  await expect(page.getByTestId('renderer-status')).toHaveAttribute('data-phase', 'running', { timeout: 25_000 });
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Pastel Paradise');
  await page.goto('/?experience=garden');
  await expect(page.getByTestId('garden-experience')).toHaveAttribute('data-phase', 'running', { timeout: 25_000 });
  await expect(page.getByTestId('asset-count')).toHaveText('26');
  await page.goto('/?experience=protagonist');
  await expect(page.getByTestId('protagonist-experience')).toHaveAttribute('data-phase', 'running', { timeout: 25_000 });
  await expect(page.getByTestId('protagonist-generator')).toHaveText('character.protagonist.mira-sunwake');
  await page.goto('/?experience=animation');
  await expect(page.getByTestId('animation-experience')).toHaveAttribute('data-phase', 'running', { timeout: 25_000 });
  await expect(page.getByTestId('animation-status')).toHaveText('ready');

  // Re-entering the default route rebuilds the dressed island cleanly.
  await page.goto('/');
  await expect(page.getByTestId('island-experience')).toHaveAttribute('data-phase', 'running', { timeout: 40_000 });
  await expect(page.getByTestId('island-revision')).toHaveText('Build 1');
  await expect(page.getByTestId('biome-instances')).toHaveText('235');
  await expect(page.getByTestId('island-region-count')).toHaveText('6 regions');
  expect(errors).toEqual([]);
});
