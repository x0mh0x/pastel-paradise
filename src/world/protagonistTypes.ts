import type { ProtagonistView } from '../camera/ProtagonistStudioCamera';

export interface ProtagonistBounds {
  readonly min: readonly [number, number, number];
  readonly max: readonly [number, number, number];
  readonly size: readonly [number, number, number];
}

export type ProtagonistGenerationStatus = 'ready' | 'invalid' | 'error';

export interface ProtagonistAssetSnapshot {
  readonly name: string;
  readonly kind: string;
  readonly seed: string;
  readonly status: ProtagonistGenerationStatus;
  readonly issues: readonly string[];
  readonly generationMs: number;
  readonly meshCount: number;
  readonly triangleCount: number;
  readonly vertexCount: number;
  readonly materialCount: number;
  readonly geometryCount: number;
  readonly bounds: ProtagonistBounds;
}

export interface ProtagonistSnapshot extends ProtagonistAssetSnapshot {
  readonly activeView: ProtagonistView;
}
