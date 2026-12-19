import { DoubleSide } from 'three';
import type { PastelMaterialSpec } from './MaterialLibrary';

export type MaterialPresetName =
  | 'paintedWood'
  | 'naturalWood'
  | 'stone'
  | 'roofThatch'
  | 'roofTile'
  | 'roofCanvas'
  | 'ceramic'
  | 'plantSurface'
  | 'petal'
  | 'leaf'
  | 'glass'
  | 'decorativeMetal'
  | 'soil'
  | 'water';

export const MATERIAL_PRESET_NAMES: readonly MaterialPresetName[] = Object.freeze([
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
  'soil',
  'water',
]);

/**
 * Shared appearance recipes for M1 production assets. Generators supply the
 * colorway while these presets keep roughness, highlight, and sheen response
 * coherent across buildings and vegetation.
 */
export const MATERIAL_PRESETS: Readonly<Record<MaterialPresetName, PastelMaterialSpec>> = Object.freeze({
  paintedWood: {
    color: '#f7e7d4',
    roughness: 0.48,
    clearcoat: 0.24,
    clearcoatRoughness: 0.38,
    sheen: 0.12,
    sheenColor: '#ffffff',
    sheenRoughness: 0.55,
  },
  naturalWood: {
    color: '#b98361',
    roughness: 0.64,
    clearcoat: 0.08,
    clearcoatRoughness: 0.5,
    sheen: 0.16,
    sheenColor: '#ffe1c4',
    sheenRoughness: 0.6,
  },
  stone: {
    color: '#d7d4e8',
    roughness: 0.82,
    clearcoat: 0.03,
    sheen: 0.08,
    sheenColor: '#ffffff',
    sheenRoughness: 0.7,
  },
  roofThatch: {
    color: '#f2a7b9',
    roughness: 0.78,
    clearcoat: 0.02,
    sheen: 0.32,
    sheenColor: '#fff0e0',
    sheenRoughness: 0.62,
  },
  roofTile: {
    color: '#f5a98f',
    roughness: 0.44,
    clearcoat: 0.26,
    clearcoatRoughness: 0.32,
    sheen: 0.2,
    sheenColor: '#fff0e8',
    sheenRoughness: 0.5,
  },
  roofCanvas: {
    color: '#d6b9ff',
    roughness: 0.7,
    clearcoat: 0.03,
    sheen: 0.28,
    sheenColor: '#fff3ff',
    sheenRoughness: 0.58,
  },
  ceramic: {
    color: '#f4d7df',
    roughness: 0.28,
    clearcoat: 0.62,
    clearcoatRoughness: 0.2,
    sheen: 0.18,
    sheenColor: '#ffffff',
    sheenRoughness: 0.35,
  },
  plantSurface: {
    color: '#6bbf9a',
    roughness: 0.56,
    clearcoat: 0.1,
    clearcoatRoughness: 0.45,
    sheen: 0.24,
    sheenColor: '#d8ffe9',
    sheenRoughness: 0.55,
  },
  petal: {
    color: '#ffffff',
    roughness: 0.4,
    clearcoat: 0.22,
    clearcoatRoughness: 0.42,
    sheen: 0.58,
    sheenColor: '#ffe6f1',
    sheenRoughness: 0.42,
    side: DoubleSide,
  },
  leaf: {
    color: '#ffffff',
    roughness: 0.5,
    clearcoat: 0.16,
    clearcoatRoughness: 0.42,
    sheen: 0.32,
    sheenColor: '#d9fff0',
    sheenRoughness: 0.5,
    side: DoubleSide,
  },
  glass: {
    color: '#b8ecff',
    roughness: 0.08,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    sheen: 0.2,
    sheenColor: '#ffffff',
    sheenRoughness: 0.2,
    emissive: '#6fd5f2',
    emissiveIntensity: 0.025,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: DoubleSide,
    ior: 1.45,
    reflectivity: 0.75,
  },
  decorativeMetal: {
    color: '#f2c96d',
    roughness: 0.26,
    metalness: 0.72,
    clearcoat: 0.38,
    clearcoatRoughness: 0.2,
    sheen: 0.12,
    sheenColor: '#fff7da',
    sheenRoughness: 0.3,
  },
  soil: {
    color: '#8f6d68',
    roughness: 0.9,
    clearcoat: 0,
    sheen: 0.05,
    sheenColor: '#f6d5c8',
    sheenRoughness: 0.8,
  },
  water: {
    color: '#8dddf2',
    roughness: 0.12,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    sheen: 0.18,
    sheenColor: '#e9fbff',
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    ior: 1.33,
  },
});
