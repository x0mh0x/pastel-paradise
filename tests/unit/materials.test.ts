import { DoubleSide } from 'three';
import { describe, expect, it } from 'vitest';
import { mixHex, shadeHex } from '../../src/materials/color';
import { createPastelMaterial, MaterialLibrary } from '../../src/materials/MaterialLibrary';
import { MATERIAL_PRESET_NAMES, MATERIAL_PRESETS } from '../../src/materials/presets';

describe('M1 material system', () => {
  it('defines all required production material presets', () => {
    const required = [
      'paintedWood',
      'naturalWood',
      'stone',
      'roofThatch',
      'roofTile',
      'roofCanvas',
      'ceramic',
      'plantSurface',
      'petal',
      'leaf',
      'glass',
      'decorativeMetal',
    ] as const;
    for (const name of required) {
      expect(MATERIAL_PRESET_NAMES).toContain(name);
      expect(MATERIAL_PRESETS[name]).toBeDefined();
    }
    expect(MATERIAL_PRESETS.paintedWood.roughness).toBeCloseTo(0.48);
    expect(MATERIAL_PRESETS.naturalWood.roughness).toBeGreaterThan(0.6);
    expect(MATERIAL_PRESETS.stone.roughness).toBeGreaterThan(0.75);
    expect(MATERIAL_PRESETS.ceramic.clearcoat).toBeGreaterThan(0.5);
    expect(MATERIAL_PRESETS.decorativeMetal.metalness).toBeGreaterThan(0.65);
    expect(MATERIAL_PRESETS.glass.transparent).toBe(true);
    expect(MATERIAL_PRESETS.glass.depthWrite).toBe(false);
    expect(MATERIAL_PRESETS.petal.side).toBe(DoubleSide);
    expect(MATERIAL_PRESETS.leaf.side).toBe(DoubleSide);
  });

  it('creates, caches, overrides, and disposes physical materials', () => {
    const library = new MaterialLibrary();
    const woodA = library.getPreset('wall:rose', 'paintedWood', { color: '#f7c6d9' });
    const woodB = library.getPreset('wall:rose', 'paintedWood', { color: '#000000' });
    const woodC = library.getPreset('wall:mint', 'paintedWood', { color: '#b8efd4' });
    expect(woodA).toBe(woodB);
    expect(woodA).not.toBe(woodC);
    expect(woodA.color.getHexString()).toBe('f7c6d9');
    expect(woodA.name).toBe('paintedWood:wall:rose');
    expect(library.has('wall:rose')).toBe(true);
    expect(library.size).toBe(2);
    expect(library.keys()).toEqual(['wall:mint', 'wall:rose']);

    const glass = library.getPreset('window:glass', 'glass', { color: '#aee9f2', opacity: 0.3 });
    expect(glass.transparent).toBe(true);
    expect(glass.opacity).toBe(0.3);
    expect(glass.depthWrite).toBe(false);
    expect(glass.side).toBe(DoubleSide);
    expect(glass.color.getHexString()).toBe('aee9f2');

    const petals = library.getPreset('petal:test', 'petal', { vertexColors: true });
    expect(petals.vertexColors).toBe(true);
    expect(petals.sheen).toBeGreaterThan(0.5);

    let disposals = 0;
    glass.addEventListener('dispose', () => {
      disposals += 1;
    });
    library.dispose();
    library.dispose();
    expect(disposals).toBe(1);
    expect(library.size).toBe(0);
    expect(library.keys()).toEqual([]);
  });

  it('supports direct material creation and controlled color mixing', () => {
    const material = createPastelMaterial({
      color: '#ffd76f',
      roughness: 0.3,
      clearcoat: 0.5,
      vertexColors: true,
      side: DoubleSide,
      name: 'custom-butter',
    });
    expect(material.name).toBe('custom-butter');
    expect(material.roughness).toBe(0.3);
    expect(material.clearcoat).toBe(0.5);
    expect(material.vertexColors).toBe(true);
    expect(material.side).toBe(DoubleSide);
    expect(material.color.getHexString()).toBe('ffd76f');
    expect(mixHex('#ff0000', '#0000ff', 0)).toBe('#ff0000');
    expect(mixHex('#ff0000', '#0000ff', 1)).toBe('#0000ff');
    expect(shadeHex('#f39ab8', 0)).toBe('#f39ab8');
    expect(shadeHex('#f39ab8', 0.4)).not.toBe('#f39ab8');
    expect(material.color.getHexString()).toBe('ffd76f');
    material.dispose();
  });
});
