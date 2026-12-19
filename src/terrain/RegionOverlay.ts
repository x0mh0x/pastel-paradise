import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  LineBasicMaterial,
  LineLoop,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
} from 'three';
import type { DisposalRegistry } from '../core/DisposalRegistry';
import type { TerrainHeightfield } from './TerrainHeightfield';
import type { TerrainRegionDefinition } from './types';

export interface RegionOverlay {
  readonly root: Group;
  readonly ringCount: number;
  readonly labelCount: number;
}

/**
 * Development-only region visualization: soft colored rings that follow the
 * terrain plus readable floating labels. Hidden by default in the showcase.
 */
export function createRegionOverlay(
  regions: readonly TerrainRegionDefinition[],
  heightfield: TerrainHeightfield,
  resources: DisposalRegistry,
): RegionOverlay {
  const root = new Group();
  root.name = 'Island.RegionOverlay';
  let labelCount = 0;
  const canCreateLabels = typeof document !== 'undefined';

  for (const region of regions) {
    const ringPoints = 72;
    const radius = region.radius * 0.9;
    const positions = new Float32Array(ringPoints * 3);
    for (let index = 0; index < ringPoints; index += 1) {
      const angle = (index / ringPoints) * Math.PI * 2;
      const x = region.center.x + Math.cos(angle) * radius;
      const z = region.center.z + Math.sin(angle) * radius;
      const p = index * 3;
      positions[p] = x;
      positions[p + 1] = heightfield.sampleHeight(x, z) + 0.16;
      positions[p + 2] = z;
    }
    const ringGeometry = new BufferGeometry();
    ringGeometry.name = `RegionRing.${region.id}`;
    ringGeometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    resources.track(ringGeometry);
    const ringMaterial = new LineBasicMaterial({
      name: `region-overlay:${region.id}`,
      color: region.overlayColor,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    });
    resources.track(ringMaterial);
    const ring = new LineLoop(ringGeometry, ringMaterial);
    ring.name = `RegionOverlay.Ring.${region.id}`;
    ring.renderOrder = 4;
    root.add(ring);

    if (canCreateLabels) {
      const texture = createLabelTexture(region);
      resources.track(texture);
      const material = new SpriteMaterial({
        name: `region-label:${region.id}`,
        map: texture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
      resources.track(material);
      const sprite = new Sprite(material);
      sprite.name = `RegionOverlay.Label.${region.id}`;
      sprite.position.set(
        region.center.x,
        heightfield.sampleHeight(region.center.x, region.center.z) + 3.25,
        region.center.z,
      );
      sprite.scale.set(10.8, 2.7, 1);
      sprite.renderOrder = 12;
      root.add(sprite);
      labelCount += 1;
    }
  }

  return Object.freeze({ root, ringCount: regions.length, labelCount });
}

function createLabelTexture(region: TerrainRegionDefinition): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (context) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    const x = 7;
    const y = 12;
    const width = canvas.width - 14;
    const height = canvas.height - 24;
    const radius = 44;
    context.beginPath();
    context.moveTo(x + radius, y);
    context.lineTo(x + width - radius, y);
    context.quadraticCurveTo(x + width, y, x + width, y + radius);
    context.lineTo(x + width, y + height - radius);
    context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    context.lineTo(x + radius, y + height);
    context.quadraticCurveTo(x, y + height, x, y + height - radius);
    context.lineTo(x, y + radius);
    context.quadraticCurveTo(x, y, x + radius, y);
    context.closePath();
    context.fillStyle = 'rgba(255, 250, 247, 0.92)';
    context.fill();
    context.lineWidth = 5;
    context.strokeStyle = region.overlayColor;
    context.stroke();

    context.beginPath();
    context.arc(58, 64, 15, 0, Math.PI * 2);
    context.fillStyle = region.overlayColor;
    context.fill();

    context.fillStyle = '#463d63';
    context.font = '600 38px "Fredoka", "Nunito", sans-serif';
    context.textBaseline = 'middle';
    context.fillText(region.displayName, 90, 66);
  }
  const texture = new CanvasTexture(canvas);
  texture.name = `RegionLabelTexture.${region.id}`;
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}
