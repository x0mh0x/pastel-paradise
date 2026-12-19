import { describe, expect, it } from 'vitest';
import { ProceduralAssetRegistry } from '../../src/procedural/ProceduralAssetRegistry';
import {
  FOUNDATION_BLOOM_ROTOR_NAME,
  foundationBloomAsset,
} from '../../src/procedural/exhibits/foundationBloom';

describe('procedural asset framework', () => {
  it('builds the deterministic Foundation Bloom diagnostic exhibit', () => {
    const first = foundationBloomAsset.create({}, { seed: 'unit-test-seed' });
    const second = foundationBloomAsset.create({}, { seed: 'unit-test-seed' });

    expect(first.metadata.kind).toBe('exhibit.foundation-bloom');
    expect(first.metadata.displayName).toBe('Foundation Bloom');
    expect(first.metadata.tags).toContain('procedural');
    expect(first.metadata.meshCount).toBe(24);
    expect(first.metadata.triangleCount).toBeGreaterThan(5_000);
    expect(first.metadata.vertexCount).toBeGreaterThan(5_000);
    expect(first.bounds.min.y).toBeLessThan(-1.4);
    expect(first.bounds.max.y).toBeGreaterThan(1);
    expect(first.metadata.triangleCount).toBe(second.metadata.triangleCount);
    expect(first.metadata.vertexCount).toBe(second.metadata.vertexCount);

    const firstRotor = first.root.getObjectByName(FOUNDATION_BLOOM_ROTOR_NAME);
    const secondRotor = second.root.getObjectByName(FOUNDATION_BLOOM_ROTOR_NAME);
    expect(firstRotor).toBeDefined();
    expect(secondRotor).toBeDefined();
    expect(firstRotor?.rotation.y).toBeCloseTo(secondRotor?.rotation.y ?? Number.NaN, 12);
    expect(first.root.getObjectByName('Pearl.Core')).toBeDefined();
    expect(first.root.getObjectByName('Pedestal')).toBeDefined();

    first.dispose();
    first.dispose();
    second.dispose();
  });

  it('rejects malformed configuration before generating geometry', () => {
    expect(() => foundationBloomAsset.create({ outerPetals: 0 })).toThrow(RangeError);
    expect(() => foundationBloomAsset.create({ outerLength: -1 })).toThrow(RangeError);
  });

  it('registers generators by stable kind and rejects duplicates', () => {
    const registry = new ProceduralAssetRegistry();
    registry.register(foundationBloomAsset);
    expect(registry.has('exhibit.foundation-bloom')).toBe(true);
    expect(registry.list()).toEqual(['exhibit.foundation-bloom']);
    expect(registry.get('exhibit.foundation-bloom')).toBe(foundationBloomAsset);
    expect(() => registry.register(foundationBloomAsset)).toThrow(/already registered/);
    expect(() => registry.get('missing.asset')).toThrow(/not registered/);
  });
});
