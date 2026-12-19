import { ISLAND_REGIONS, regionWeightAt } from '../terrain/regions';
import type { TerrainHeightfield } from '../terrain/TerrainHeightfield';
import { estimateShoreDistance, findExclusionZone } from './BiomePlacement';
import type {
  BiomeExclusionZone,
  BiomePlacement,
  BiomeSpeciesDefinition,
  BiomeTemplateDefinition,
  BiomeValidationIssue,
} from './biomeTypes';

export interface BiomeValidationOptions {
  readonly heightfield: TerrainHeightfield;
  readonly species: readonly BiomeSpeciesDefinition[];
  readonly templates: readonly BiomeTemplateDefinition[];
  readonly exclusions: readonly BiomeExclusionZone[];
  readonly tolerance?: number;
}

/** Structural and physical validation used by tests and generation diagnostics. */
export function validateBiomePlacements(
  placements: readonly BiomePlacement[],
  options: BiomeValidationOptions,
): readonly BiomeValidationIssue[] {
  const issues: BiomeValidationIssue[] = [];
  const tolerance = options.tolerance ?? 0.025;
  const speciesMap = new Map(options.species.map((entry) => [entry.id, entry]));
  const templateMap = new Map(options.templates.map((entry) => [entry.id, entry]));
  const add = (index: number, placement: BiomePlacement, issue: string): void => {
    issues.push(Object.freeze({ placementIndex: index, speciesId: placement.speciesId, issue }));
  };

  for (let index = 0; index < placements.length; index += 1) {
    const placement = placements[index];
    if (!placement) continue;
    const species = speciesMap.get(placement.speciesId);
    const template = templateMap.get(placement.templateId);
    if (!species) {
      add(index, placement, 'unknown species');
      continue;
    }
    if (!template) {
      add(index, placement, 'unknown template');
      continue;
    }
    if (![placement.x, placement.y, placement.z, placement.rotationY, placement.scale, placement.tint].every(Number.isFinite)) {
      add(index, placement, 'non-finite transform');
      continue;
    }
    if (placement.scale < species.scaleRange[0] - 1e-6 || placement.scale > species.scaleRange[1] + 1e-6) {
      add(index, placement, 'scale outside species range');
    }
    const terrainHeight = options.heightfield.sampleHeight(placement.x, placement.z);
    const expectedY = terrainHeight + template.groundOffset * placement.scale;
    if (Math.abs(placement.y - expectedY) > tolerance) {
      add(index, placement, `grounding mismatch (${placement.y.toFixed(3)} vs ${expectedY.toFixed(3)})`);
    }
    if (Math.abs(placement.y - terrainHeight) > Math.max(0.32, Math.abs(template.groundOffset) * placement.scale + tolerance)) {
      add(index, placement, 'floating or excessively buried');
    }
    const normal = options.heightfield.sampleNormal(placement.x, placement.z);
    const slope = 1 - normal.y;
    if (slope > species.maxSlope + tolerance) {
      add(index, placement, `slope ${slope.toFixed(3)} exceeds ${species.maxSlope}`);
    }
    if (placement.terrainHeight < species.minElevation - tolerance || placement.terrainHeight > species.maxElevation + tolerance) {
      add(index, placement, 'elevation outside species range');
    }
    const shoreDistance = estimateShoreDistance(
      options.heightfield,
      placement.x,
      placement.z,
      Math.max(species.maxShoreDistance ?? 12, 8),
    );
    if (shoreDistance < species.minShoreDistance - tolerance) {
      add(index, placement, `shore distance ${shoreDistance.toFixed(2)} below minimum`);
    }
    if (species.maxShoreDistance !== undefined && shoreDistance > species.maxShoreDistance + tolerance) {
      add(index, placement, `shore distance ${shoreDistance.toFixed(2)} above maximum`);
    }
    const regionWeight = regionWeightAt(ISLAND_REGIONS[species.regionId], placement.x, placement.z);
    if (regionWeight < species.minRegionWeight - tolerance) {
      add(index, placement, 'outside region influence');
    }
    if (findExclusionZone(placement.x, placement.z, species.category, species.layer, options.exclusions)) {
      add(index, placement, 'inside exclusion zone');
    }
    for (let otherIndex = index + 1; otherIndex < placements.length; otherIndex += 1) {
      const other = placements[otherIndex];
      if (!other || other.spacingGroup !== placement.spacingGroup) continue;
      const minimum = Math.max(placement.spacing, other.spacing);
      if (Math.hypot(placement.x - other.x, placement.z - other.z) < minimum - tolerance) {
        add(index, placement, `spacing violation with placement ${otherIndex}`);
      }
    }
  }
  return Object.freeze(issues);
}
