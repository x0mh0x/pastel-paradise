import * as THREE from 'three';

/**
 * M0 exhibit framing camera. It keeps the diagnostic bloom centered and backs
 * away on narrow viewports. It is intentionally not the final third-person rig.
 */
export class PreludeCamera {
  readonly camera: THREE.PerspectiveCamera;
  private readonly basePosition = new THREE.Vector3(4.15, 3.45, 6.2);
  private readonly target = new THREE.Vector3(0, -0.02, 0);

  constructor() {
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
    this.update(0);
  }

  update(_elapsedSeconds: number): void {
    const aspect = Math.max(this.camera.aspect, 0.45);
    const fit = aspect < 1.08 ? Math.min(2.05, 1.08 / aspect) : 1;
    this.camera.position.copy(this.basePosition).multiplyScalar(fit);
    this.camera.lookAt(this.target);
  }
}
