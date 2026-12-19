import { DoubleSide, type MeshPhysicalMaterial } from 'three';
import type { ProceduralBuildContext } from '../../procedural/defineProceduralAsset';
import type { ProtagonistPalette } from './config';

export type ProtagonistMaterialKey =
  | 'skin'
  | 'skinVertex'
  | 'skinWarm'
  | 'hair'
  | 'hairVertex'
  | 'eyeWhite'
  | 'iris'
  | 'pupil'
  | 'catchlight'
  | 'lash'
  | 'brow'
  | 'lip'
  | 'lipLight'
  | 'freckle'
  | 'coralFabric'
  | 'coralFabricLight'
  | 'creamFabric'
  | 'creamFabricShadow'
  | 'tealFabric'
  | 'tealFabricLight'
  | 'tealPetal'
  | 'creamPetal'
  | 'ribbon'
  | 'ribbonLight'
  | 'leather'
  | 'leatherLight'
  | 'leatherDark'
  | 'sole'
  | 'metal'
  | 'sock';

/** Character-specific material recipes built on the M1 physical material library. */
export function getProtagonistMaterial(
  context: ProceduralBuildContext,
  palette: ProtagonistPalette,
  key: ProtagonistMaterialKey,
): MeshPhysicalMaterial {
  const materialKey = `protagonist.${key}`;
  switch (key) {
    case 'skin':
      return context.materials.get(materialKey, {
        color: palette.skin,
        roughness: 0.55,
        clearcoat: 0.08,
        clearcoatRoughness: 0.55,
        sheen: 0.28,
        sheenColor: palette.skinLight,
        sheenRoughness: 0.55,
      });
    case 'skinVertex':
      return context.materials.get(materialKey, {
        color: '#ffffff',
        vertexColors: true,
        roughness: 0.55,
        clearcoat: 0.08,
        clearcoatRoughness: 0.55,
        sheen: 0.28,
        sheenColor: palette.skinLight,
        sheenRoughness: 0.55,
      });
    case 'skinWarm':
      return context.materials.get(materialKey, {
        color: palette.skinWarm,
        roughness: 0.58,
        clearcoat: 0.05,
        sheen: 0.22,
        sheenColor: palette.blush,
      });
    case 'hair':
      return context.materials.get(materialKey, {
        color: palette.hair,
        roughness: 0.36,
        clearcoat: 0.26,
        clearcoatRoughness: 0.34,
        sheen: 0.55,
        sheenColor: palette.hairLight,
        sheenRoughness: 0.38,
      });
    case 'hairVertex':
      return context.materials.get(materialKey, {
        color: '#ffffff',
        vertexColors: true,
        roughness: 0.36,
        clearcoat: 0.26,
        clearcoatRoughness: 0.34,
        sheen: 0.55,
        sheenColor: palette.hairLight,
        sheenRoughness: 0.38,
      });
    case 'eyeWhite':
      return context.materials.get(materialKey, {
        color: palette.eyeWhite,
        roughness: 0.17,
        clearcoat: 0.7,
        clearcoatRoughness: 0.12,
        sheen: 0.12,
        sheenColor: '#ffffff',
        emissive: '#fff4ee',
        emissiveIntensity: 0.025,
      });
    case 'iris':
      return context.materials.get(materialKey, {
        color: '#ffffff',
        vertexColors: true,
        roughness: 0.15,
        clearcoat: 0.82,
        clearcoatRoughness: 0.1,
        sheen: 0.22,
        sheenColor: palette.irisCenter,
        emissive: palette.irisMid,
        emissiveIntensity: 0.035,
      });
    case 'pupil':
      return context.materials.get(materialKey, {
        color: palette.pupil,
        roughness: 0.13,
        clearcoat: 0.68,
        clearcoatRoughness: 0.08,
      });
    case 'catchlight':
      return context.materials.get(materialKey, {
        color: '#ffffff',
        roughness: 0.18,
        clearcoat: 0.6,
        emissive: '#ffffff',
        emissiveIntensity: 0.62,
      });
    case 'lash':
      return context.materials.get(materialKey, {
        color: palette.lash,
        roughness: 0.5,
        sheen: 0.2,
        sheenColor: palette.hairLight,
      });
    case 'brow':
      return context.materials.get(materialKey, {
        color: palette.brow,
        roughness: 0.56,
        sheen: 0.24,
        sheenColor: palette.hairLight,
      });
    case 'lip':
      return context.materials.get(materialKey, {
        color: palette.lip,
        roughness: 0.38,
        clearcoat: 0.26,
        clearcoatRoughness: 0.35,
        sheen: 0.34,
        sheenColor: palette.lipLight,
      });
    case 'lipLight':
      return context.materials.get(materialKey, {
        color: palette.lipLight,
        roughness: 0.36,
        clearcoat: 0.3,
        clearcoatRoughness: 0.32,
        sheen: 0.36,
        sheenColor: '#ffd6dd',
      });
    case 'freckle':
      return context.materials.get(materialKey, {
        color: palette.freckle,
        roughness: 0.62,
        sheen: 0.1,
        sheenColor: palette.skinLight,
      });
    case 'coralFabric':
      return context.materials.get(materialKey, {
        color: palette.coral,
        roughness: 0.7,
        clearcoat: 0.035,
        clearcoatRoughness: 0.65,
        sheen: 0.48,
        sheenColor: palette.coralLight,
        sheenRoughness: 0.6,
        side: DoubleSide,
      });
    case 'coralFabricLight':
      return context.materials.get(materialKey, {
        color: palette.coralLight,
        roughness: 0.62,
        clearcoat: 0.05,
        sheen: 0.5,
        sheenColor: palette.creamLight,
        side: DoubleSide,
      });
    case 'creamFabric':
      return context.materials.get(materialKey, {
        color: palette.cream,
        roughness: 0.72,
        clearcoat: 0.025,
        sheen: 0.42,
        sheenColor: palette.creamLight,
        sheenRoughness: 0.62,
        side: DoubleSide,
      });
    case 'creamFabricShadow':
      return context.materials.get(materialKey, {
        color: palette.creamShadow,
        roughness: 0.74,
        sheen: 0.34,
        sheenColor: palette.creamLight,
        side: DoubleSide,
      });
    case 'tealFabric':
      return context.materials.get(materialKey, {
        color: palette.teal,
        roughness: 0.67,
        clearcoat: 0.04,
        sheen: 0.5,
        sheenColor: palette.tealLight,
        sheenRoughness: 0.58,
        side: DoubleSide,
      });
    case 'tealFabricLight':
      return context.materials.get(materialKey, {
        color: palette.tealLight,
        roughness: 0.62,
        clearcoat: 0.06,
        sheen: 0.52,
        sheenColor: '#d7fff5',
        side: DoubleSide,
      });
    case 'tealPetal':
      return context.materials.get(materialKey, {
        color: '#ffffff',
        vertexColors: true,
        roughness: 0.6,
        clearcoat: 0.06,
        clearcoatRoughness: 0.5,
        sheen: 0.56,
        sheenColor: palette.tealLight,
        sheenRoughness: 0.5,
        side: DoubleSide,
      });
    case 'creamPetal':
      return context.materials.get(materialKey, {
        color: '#ffffff',
        vertexColors: true,
        roughness: 0.68,
        clearcoat: 0.035,
        sheen: 0.46,
        sheenColor: palette.creamLight,
        side: DoubleSide,
      });
    case 'ribbon':
      return context.materials.get(materialKey, {
        color: palette.ribbon,
        roughness: 0.42,
        clearcoat: 0.12,
        sheen: 0.58,
        sheenColor: palette.ribbonLight,
        sheenRoughness: 0.36,
        side: DoubleSide,
      });
    case 'ribbonLight':
      return context.materials.get(materialKey, {
        color: palette.ribbonLight,
        roughness: 0.4,
        clearcoat: 0.12,
        sheen: 0.55,
        sheenColor: '#e1fff7',
        side: DoubleSide,
      });
    case 'leather':
      return context.materials.get(materialKey, {
        color: palette.leather,
        roughness: 0.5,
        clearcoat: 0.14,
        clearcoatRoughness: 0.4,
        sheen: 0.24,
        sheenColor: palette.leatherLight,
      });
    case 'leatherDark':
      return context.materials.get(materialKey, {
        color: palette.leatherDark,
        roughness: 0.54,
        clearcoat: 0.1,
        sheen: 0.2,
        sheenColor: palette.leatherLight,
      });
    case 'leatherLight':
      return context.materials.get(materialKey, {
        color: palette.leatherLight,
        roughness: 0.47,
        clearcoat: 0.16,
        clearcoatRoughness: 0.38,
        sheen: 0.26,
        sheenColor: '#ffe1cb',
      });
    case 'sole':
      return context.materials.get(materialKey, {
        color: palette.sole,
        roughness: 0.72,
        clearcoat: 0.04,
        sheen: 0.12,
        sheenColor: palette.leatherLight,
      });
    case 'metal':
      return context.materials.get(materialKey, {
        color: palette.metal,
        roughness: 0.28,
        metalness: 0.68,
        clearcoat: 0.36,
        clearcoatRoughness: 0.22,
        sheen: 0.14,
        sheenColor: '#fff5cf',
      });
    case 'sock':
      return context.materials.get(materialKey, {
        color: palette.sock,
        roughness: 0.8,
        clearcoat: 0.015,
        sheen: 0.36,
        sheenColor: palette.creamLight,
        sheenRoughness: 0.66,
      });
  }
}
