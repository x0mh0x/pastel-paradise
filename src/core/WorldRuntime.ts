import type { Scene } from 'three';
import type { FrameInfo } from '../rendering/RenderLoop';

/**
 * Contract between the rendering shell and any scene content. Gameplay worlds,
 * menus, or diagnostic exhibits can satisfy it without depending on renderer
 * internals or React.
 */
export interface WorldRuntime {
  readonly scene: Scene;
  update(frame: FrameInfo): void;
  dispose(): void;
}
