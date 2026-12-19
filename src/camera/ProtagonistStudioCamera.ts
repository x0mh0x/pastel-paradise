import * as THREE from 'three';
import { HEAD_CENTER_Y } from '../characters/protagonist/head';
import { clamp } from '../utilities/math';

export const PROTAGONIST_SHOWCASE_STAGE_Y = 0.08;

export const PROTAGONIST_VIEW_IDS = ['showcase', 'front', 'three-quarter', 'side', 'back', 'face-detail'] as const;
export type ProtagonistView = (typeof PROTAGONIST_VIEW_IDS)[number];

export interface ProtagonistViewDescriptor {
  readonly id: ProtagonistView;
  readonly label: string;
}

export const PROTAGONIST_VIEWS: readonly ProtagonistViewDescriptor[] = Object.freeze([
  { id: 'showcase', label: 'Showcase' },
  { id: 'front', label: 'Front' },
  { id: 'three-quarter', label: 'Three-quarter' },
  { id: 'side', label: 'Side' },
  { id: 'back', label: 'Back' },
  { id: 'face-detail', label: 'Face detail' },
]);

interface ViewPreset {
  readonly yaw: number;
  readonly pitch: number;
  readonly distance: number;
  readonly target: THREE.Vector3;
  readonly fov: number;
}

const BODY_TARGET = new THREE.Vector3(0, 0.99, 0);
const FACE_TARGET = new THREE.Vector3(0, HEAD_CENTER_Y + PROTAGONIST_SHOWCASE_STAGE_Y + 0.005, 0.01);

const VIEW_PRESETS: Readonly<Record<ProtagonistView, ViewPreset>> = Object.freeze({
  showcase: { yaw: 0.5, pitch: 0.12, distance: 4.45, target: new THREE.Vector3(0, 0.99, 0), fov: 32 },
  front: { yaw: 0, pitch: 0.035, distance: 4.35, target: BODY_TARGET, fov: 32 },
  'three-quarter': { yaw: 0.64, pitch: 0.07, distance: 4.32, target: BODY_TARGET, fov: 32 },
  side: { yaw: Math.PI / 2, pitch: 0.055, distance: 4.3, target: BODY_TARGET, fov: 32 },
  back: { yaw: Math.PI, pitch: 0.06, distance: 4.35, target: BODY_TARGET, fov: 32 },
  'face-detail': { yaw: 0.18, pitch: 0.015, distance: 1.3, target: FACE_TARGET, fov: 30 },
});

/**
 * M2 presentation camera for the protagonist atelier. Named inspection views
 * set a controlled studio framing; pointer drag and wheel add temporary orbit
 * and zoom offsets until reset or a view is selected again.
 */
export class ProtagonistStudioCamera {
  readonly camera: THREE.PerspectiveCamera;
  private activeView: ProtagonistView = 'showcase';
  private yawOffset = 0;
  private pitchOffset = 0;
  private zoomFactor = 1;

  constructor() {
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.05, 40);
    this.update(0);
  }

  get view(): ProtagonistView {
    return this.activeView;
  }

  setView(view: ProtagonistView): void {
    if (!(view in VIEW_PRESETS)) throw new RangeError(`Unknown protagonist view: ${view}`);
    this.activeView = view;
    this.yawOffset = 0;
    this.pitchOffset = 0;
    this.zoomFactor = 1;
    this.update(0);
  }

  orbit(deltaX: number, deltaY: number): void {
    this.yawOffset -= deltaX * 0.006;
    this.pitchOffset = clamp(this.pitchOffset + deltaY * 0.0045, -0.38, 0.62);
  }

  zoom(delta: number): void {
    this.zoomFactor = clamp(this.zoomFactor * (1 + delta * 0.001), 0.52, 1.65);
  }

  reset(): void {
    this.yawOffset = 0;
    this.pitchOffset = 0;
    this.zoomFactor = 1;
  }

  update(_elapsedSeconds: number): void {
    const preset = VIEW_PRESETS[this.activeView];
    const aspect = Math.max(this.camera.aspect, 0.5);
    const fit = aspect < 0.95 ? Math.min(1.7, 0.95 / aspect) : 1;
    const distance = preset.distance * this.zoomFactor * fit;
    const yaw = preset.yaw + this.yawOffset;
    const pitch = clamp(preset.pitch + this.pitchOffset, -0.28, 1.0);
    const horizontal = Math.cos(pitch) * distance;
    this.camera.fov = preset.fov;
    this.camera.position.set(
      preset.target.x + Math.sin(yaw) * horizontal,
      preset.target.y + Math.sin(pitch) * distance,
      preset.target.z + Math.cos(yaw) * horizontal,
    );
    this.camera.lookAt(preset.target);
    this.camera.updateProjectionMatrix();
  }
}
