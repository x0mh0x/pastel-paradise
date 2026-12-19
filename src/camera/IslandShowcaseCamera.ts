import * as THREE from 'three';
import { clamp } from '../utilities/math';

export const ISLAND_VIEW_IDS = [
  'three-quarter',
  'village',
  'top-down',
  'low-angle',
  'coastline',
  'meadow',
  'woods',
  'peaks',
  'plateau',
  'materials',
  'detail',
] as const;

export type IslandViewId = (typeof ISLAND_VIEW_IDS)[number];

export interface IslandViewDescriptor {
  readonly id: IslandViewId;
  readonly label: string;
  readonly shortLabel: string;
}

export const ISLAND_VIEWS: readonly IslandViewDescriptor[] = Object.freeze([
  { id: 'three-quarter', label: 'Elevated three-quarter', shortLabel: 'Elevated' },
  { id: 'village', label: 'Welcome Village', shortLabel: 'Village' },
  { id: 'top-down', label: 'Top-down atlas', shortLabel: 'Top-down' },
  { id: 'low-angle', label: 'Low-angle silhouette', shortLabel: 'Low angle' },
  { id: 'coastline', label: 'Coral Coast shoreline', shortLabel: 'Coastline' },
  { id: 'meadow', label: 'Blossom Meadows', shortLabel: 'Meadow' },
  { id: 'woods', label: 'Whispering Woods', shortLabel: 'Woods' },
  { id: 'peaks', label: 'Cloudberry Peaks', shortLabel: 'Peaks' },
  { id: 'plateau', label: 'Starlight plateau', shortLabel: 'Plateau' },
  { id: 'materials', label: 'Material transition', shortLabel: 'Materials' },
  { id: 'detail', label: 'Vegetation detail', shortLabel: 'Detail' },
]);

interface IslandViewPreset {
  readonly yaw: number;
  readonly pitch: number;
  readonly distance: number;
  readonly target: THREE.Vector3;
  readonly fov: number;
  readonly shiftX: number;
}

const PRESETS: Readonly<Record<IslandViewId, IslandViewPreset>> = Object.freeze({
  'three-quarter': {
    yaw: 0.62,
    pitch: 0.52,
    distance: 158,
    target: new THREE.Vector3(0, 2.2, 0),
    fov: 34,
    shiftX: 4.6,
  },
  village: {
    yaw: 0.72,
    pitch: 0.44,
    distance: 31,
    target: new THREE.Vector3(0, 1.8, 0),
    fov: 34,
    shiftX: 0.8,
  },
  'top-down': {
    yaw: 0.01,
    pitch: 1.39,
    distance: 158,
    target: new THREE.Vector3(0, 1.5, -4.5),
    fov: 35,
    shiftX: 5.0,
  },
  'low-angle': {
    yaw: 0.28,
    pitch: 0.16,
    distance: 118,
    target: new THREE.Vector3(0, 4.8, -2),
    fov: 36,
    shiftX: 2.6,
  },
  coastline: {
    yaw: 0.12,
    pitch: 0.22,
    distance: 54,
    target: new THREE.Vector3(4, 1.25, 25),
    fov: 35,
    shiftX: 1.4,
  },
  meadow: {
    yaw: 0.9,
    pitch: 0.43,
    distance: 34,
    target: new THREE.Vector3(-20, 3.6, 1),
    fov: 34,
    shiftX: 0.8,
  },
  woods: {
    yaw: 0.84,
    pitch: 0.36,
    distance: 32,
    target: new THREE.Vector3(19, 5.2, -9),
    fov: 35,
    shiftX: 0.9,
  },
  peaks: {
    yaw: 0.36,
    pitch: 0.28,
    distance: 78,
    target: new THREE.Vector3(-8, 7.4, -25),
    fov: 35,
    shiftX: 1.0,
  },
  plateau: {
    yaw: 0.88,
    pitch: 0.3,
    distance: 44,
    target: new THREE.Vector3(22, 6.7, 12),
    fov: 34,
    shiftX: 0.9,
  },
  materials: {
    yaw: 0.82,
    pitch: 0.48,
    distance: 40,
    target: new THREE.Vector3(-9, 2.8, -1),
    fov: 34,
    shiftX: 0.8,
  },
  detail: {
    yaw: 0.86,
    pitch: 0.16,
    distance: 6.4,
    target: new THREE.Vector3(-17.9, 4.08, 4.1),
    fov: 32,
    shiftX: 0.35,
  },
});

/**
 * M4.1 development inspection camera. Named views frame geography and terrain
 * quality; drag-orbit and zoom are offsets until the view or reset is applied.
 * This is intentionally not the final third-person gameplay camera.
 */
export class IslandShowcaseCamera {
  readonly camera: THREE.PerspectiveCamera;
  private activeView: IslandViewId = 'three-quarter';
  private azimuthOffset = 0;
  private pitchOffset = 0;
  private zoomFactor = 1;
  private readonly target = new THREE.Vector3();

  constructor() {
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.4, 1400);
    this.update(0);
  }

  get view(): IslandViewId {
    return this.activeView;
  }

  setView(view: IslandViewId): void {
    if (!(view in PRESETS)) throw new RangeError(`Unknown island view: ${view}`);
    this.activeView = view;
    this.reset();
    this.update(0);
  }

  orbit(deltaX: number, deltaY: number): void {
    this.azimuthOffset -= deltaX * 0.0052;
    this.pitchOffset = clamp(this.pitchOffset + deltaY * 0.0042, -0.5, 0.55);
  }

  zoom(delta: number): void {
    this.zoomFactor = clamp(this.zoomFactor * (1 + delta * 0.001), 0.42, 1.7);
  }

  reset(): void {
    this.azimuthOffset = 0;
    this.pitchOffset = 0;
    this.zoomFactor = 1;
  }

  update(_elapsedSeconds: number): void {
    const preset = PRESETS[this.activeView];
    const aspect = Math.max(this.camera.aspect, 0.5);
    const fit = aspect < 1.45 ? Math.min(1.75, 1.45 / aspect) : 1;
    const distance = preset.distance * this.zoomFactor * fit;
    const shift = aspect > 1.3 ? preset.shiftX : 0;
    this.target.copy(preset.target);
    this.target.x += shift;
    const yaw = preset.yaw + this.azimuthOffset;
    const pitch = clamp(preset.pitch + this.pitchOffset, 0.07, 1.46);
    const horizontal = Math.cos(pitch) * distance;
    this.camera.fov = preset.fov;
    this.camera.position.set(
      this.target.x + Math.sin(yaw) * horizontal,
      this.target.y + Math.sin(pitch) * distance,
      this.target.z + Math.cos(yaw) * horizontal,
    );
    this.camera.lookAt(this.target);
    this.camera.updateProjectionMatrix();
  }
}
