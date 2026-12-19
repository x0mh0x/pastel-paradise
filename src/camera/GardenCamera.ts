import * as THREE from 'three';
import { clamp } from '../utilities/math';

/**
 * M1 validation-garden presentation camera. It supports optional drag-orbit and
 * wheel zoom for inspection, but remains a diagnostic camera rather than the
 * M6 third-person exploration rig.
 */
export class GardenCamera {
  readonly camera: THREE.PerspectiveCamera;
  private readonly baseAzimuth = 0.3;
  private readonly baseElevation = 0.47;
  private readonly baseDistance = 28;
  private azimuthOffset = 0;
  private elevationOffset = 0;
  private zoomFactor = 1;
  private readonly target = new THREE.Vector3();

  constructor() {
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 120);
    this.update(0);
  }

  orbit(deltaX: number, deltaY: number): void {
    this.azimuthOffset -= deltaX * 0.0055;
    this.elevationOffset = clamp(this.elevationOffset + deltaY * 0.0045, -0.22, 0.48);
  }

  zoom(delta: number): void {
    this.zoomFactor = clamp(this.zoomFactor * (1 + delta * 0.001), 0.68, 1.35);
  }

  reset(): void {
    this.azimuthOffset = 0;
    this.elevationOffset = 0;
    this.zoomFactor = 1;
  }

  update(_elapsedSeconds: number): void {
    const aspect = Math.max(this.camera.aspect, 0.5);
    const fit = aspect < 1.55 ? Math.min(1.6, 1.55 / aspect) : 1;
    const distance = this.baseDistance * this.zoomFactor * fit;
    const azimuth = this.baseAzimuth + this.azimuthOffset;
    const elevation = clamp(this.baseElevation + this.elevationOffset, 0.2, 1.05);
    const targetX = aspect > 1.3 ? 2.45 : 0;
    this.target.set(targetX, 0.82, -0.12);
    const horizontal = Math.cos(elevation) * distance;
    this.camera.position.set(
      this.target.x + Math.sin(azimuth) * horizontal,
      this.target.y + Math.sin(elevation) * distance,
      this.target.z + Math.cos(azimuth) * horizontal,
    );
    this.camera.lookAt(this.target);
  }
}
