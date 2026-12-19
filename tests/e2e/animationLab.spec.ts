import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = path.resolve('docs/screenshots');

const REQUIRED_ANIMATIONS = [
  { id: 'idle', label: 'Idle', file: 'm3-idle.png', waitMs: 900 },
  { id: 'walk', label: 'Walk', file: 'm3-walk.png', waitMs: 750 },
  { id: 'run', label: 'Run', file: 'm3-run.png', waitMs: 650 },
  { id: 'jump', label: 'Jump', file: 'm3-jump.png', waitMs: 2300, freezePose: true },
  { id: 'wave', label: 'Wave', file: 'm3-wave.png', waitMs: 2600, freezePose: true },
  { id: 'celebration', label: 'Celebration', file: 'm3-celebration.png', waitMs: 3600, freezePose: true },
] as const;

test('renders the M3 animation laboratory with clips, expressions, playback, and camera controls', async ({ page }) => {
  test.setTimeout(240_000);
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?experience=animation');

  const experience = page.getByTestId('animation-experience');
  const status = page.getByTestId('renderer-status');
  const inspector = page.getByTestId('animation-inspector');
  const canvas = page.locator('canvas.game-canvas');

  await expect(experience).toHaveAttribute('data-phase', 'running', { timeout: 30_000 });
  await expect(status).toContainText('WebGL 2');
  await expect(status).toContainText(/[1-9]\d* fps/, { timeout: 15_000 });
  await expect(status).toContainText(/\d[\d,]* tris/);
  await expect(page.getByTestId('animation-panel')).toBeVisible();
  await expect(page.getByTestId('animation-status')).toHaveText('ready');
  await expect(page.getByTestId('animation-generator')).toHaveText(
    'character.protagonist.mira-sunwake.rigged',
  );
  await expect(page.getByTestId('inspector-animation')).toHaveText('Idle');
  await expect(page.getByTestId('inspector-expression')).toHaveText('Neutral');
  await expect(page.getByTestId('inspector-speed')).toHaveText('1.00×');
  await expect(page.getByTestId('inspector-bones')).toHaveText('56');
  await expect(page.getByTestId('inspector-skinned')).toHaveText('60');
  await expect(page.getByTestId('inspector-triangles')).toHaveText('53,306');
  await expect(page.getByTestId('inspector-state')).toHaveText('playing');
  await expect(page.getByTestId('inspector-secondary')).toContainText('Stable');
  await expect(page.getByTestId('active-view-label')).toHaveText('Showcase');

  await expect(canvas).toBeVisible();
  const canvasState = await canvas.evaluate((element: HTMLCanvasElement) => ({
    width: element.width,
    height: element.height,
    webgl2: element.getContext('webgl2') !== null,
  }));
  expect(canvasState.webgl2).toBe(true);
  expect(canvasState.width).toBeGreaterThan(1200);
  expect(canvasState.height).toBeGreaterThan(700);

  for (const animation of REQUIRED_ANIMATIONS) {
    const freezePose = 'freezePose' in animation && animation.freezePose;
    if (animation.id === 'jump') {
      // Leave headroom for the airborne pose while keeping the full body framed.
      await page.mouse.move(720, 450);
      await page.mouse.wheel(0, 160);
      await page.waitForTimeout(250);
    }
    if (freezePose) {
      // Slow the clip before playback so the peak gesture is easy to freeze
      // deterministically even on a busy software-rendered test machine.
      await page.getByTestId('playback-speed').fill('0.25');
      await expect(page.getByTestId('inspector-speed')).toHaveText('0.25×');
      await page.waitForTimeout(150);
    }
    await page.getByTestId(`animation-${animation.id}`).click();
    await expect(experience).toHaveAttribute('data-active-animation', animation.id);
    await expect(page.getByTestId('active-animation-label')).toHaveText(animation.label);
    await expect(page.getByTestId(`animation-${animation.id}`)).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(animation.waitMs);
    if (freezePose) {
      // Freeze one-shot/gesture poses at their readable peak while the screenshot is captured.
      await page.getByTestId('playback-pause').evaluate((button: HTMLButtonElement) => button.click());
      await expect(page.getByTestId('inspector-state')).toHaveText('paused');
      await page.getByTestId('playback-speed').fill('1.00');
      await expect(page.getByTestId('inspector-speed')).toHaveText('1.00×');
      await page.waitForTimeout(120);
    }
    const screenshot = await page.screenshot({
      path: path.join(SCREENSHOT_DIR, animation.file),
    });
    expect(screenshot.byteLength, `${animation.file} screenshot size`).toBeGreaterThan(80_000);
    if (freezePose) {
      await page.getByTestId('playback-reset').evaluate((button: HTMLButtonElement) => button.click());
    }
    if (animation.id === 'jump') await page.getByTestId('view-showcase').click();
  }

  // Exercise every expression control, then capture a happy face close-up.
  for (const expression of ['neutral', 'happy', 'surprised', 'curious', 'blinking'] as const) {
    await page.getByTestId(`expression-${expression}`).click();
    await page.waitForTimeout(expression === 'blinking' ? 120 : 250);
  }
  await page.getByTestId('expression-happy').click();
  await expect(experience).toHaveAttribute('data-active-expression', 'happy');
  await page.getByTestId('view-face-detail').click();
  await expect(experience).toHaveAttribute('data-active-view', 'face-detail');
  await expect(page.getByTestId('active-view-label')).toHaveText('Face detail');
  await page.waitForTimeout(650);
  const faceScreenshot = await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'm3-face-expressions.png'),
  });
  expect(faceScreenshot.byteLength).toBeGreaterThan(80_000);

  // Pause, play, resume, reset, and speed controls all update the controller.
  await page.getByTestId('view-showcase').click();
  await page.getByTestId('animation-walk').click();
  await page.getByTestId('playback-pause').click();
  await expect(page.getByTestId('inspector-state')).toHaveText('paused');
  await page.getByTestId('playback-play').click();
  await expect(page.getByTestId('inspector-state')).toHaveText('playing');
  await page.getByTestId('playback-pause').click();
  await page.getByTestId('playback-resume').click();
  await expect(page.getByTestId('inspector-state')).toHaveText('playing');
  await page.getByTestId('playback-speed').fill('1.50');
  await expect(page.getByTestId('inspector-speed')).toHaveText('1.50×');
  await page.getByTestId('playback-reset').click();
  await expect(page.getByTestId('inspector-animation')).toHaveText('Idle');
  await expect(page.getByTestId('inspector-expression')).toHaveText('Neutral');
  await expect(page.getByTestId('inspector-speed')).toHaveText('1.00×');

  // Orbit, zoom, and reset operate against the live M3 camera.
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

  // Capture the complete laboratory UI after the camera returns to full body.
  await page
    .getByTestId('animation-panel')
    .evaluate((panel: HTMLElement) => panel.scrollTo({ top: 0 }));
  await page.waitForTimeout(120);
  const labScreenshot = await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'm3-animation-laboratory.png'),
  });
  expect(labScreenshot.byteLength).toBeGreaterThan(80_000);

  // M0, M1, and M2 routes remain independently reachable.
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

  // Re-entering M3 after full teardown must leave the renderer healthy.
  await page.goto('/?experience=animation');
  await expect(page.getByTestId('animation-experience')).toHaveAttribute('data-phase', 'running', {
    timeout: 30_000,
  });
  await expect(page.getByTestId('animation-status')).toHaveText('ready');
  await expect(inspector).toContainText('Technical inspector');
  expect(errors).toEqual([]);
});
