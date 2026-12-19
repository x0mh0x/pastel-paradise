import { SeededRandom } from '../utilities/SeededRandom';
import { evaluateBiomeCandidate, pointInRegionDisk } from './BiomePlacement';
import type {
  BiomePlacement,
  BiomePlacementContext,
  BiomeSpeciesDefinition,
  BiomeTemplateDefinition,
} from './biomeTypes';

export interface BiomeScatterResult {
  readonly placements: readonly BiomePlacement[];
  readonly attempted: number;
  readonly rejected: number;
}

/**
 * Deterministic cluster-aware scatter. Each species owns an independent random
 * stream, while spacing groups are shared so trees, shrubs, rocks, and flower
 * clusters maintain organic separation without forming a grid.
 */
export function scatterBiomeDressing(
  speciesList: readonly BiomeSpeciesDefinition[],
  templates: ReadonlyMap<string, BiomeTemplateDefinition>,
  context: BiomePlacementContext,
  densityMultiplier: number,
): BiomeScatterResult {
  const placements: BiomePlacement[] = [];
  const spacingGroups = new Map<string, BiomePlacement[]>();
  let attempted = 0;
  let rejected = 0;
  let clusterSequence = 0;

  for (const species of speciesList) {
    const template = templates.get(species.templateId);
    if (!template) throw new RangeError(`Unknown biome template "${species.templateId}" for species "${species.id}".`);
    if (template.category !== species.category || template.layer !== species.layer) {
      throw new RangeError(`Biome species "${species.id}" does not match template category/layer.`);
    }
    const targetCount = Math.max(1, Math.round(species.count * densityMultiplier));
    const random = new SeededRandom(`${context.seed}:biome-species:${species.id}`);
    const group = spacingGroups.get(species.spacingGroup) ?? [];
    spacingGroups.set(species.spacingGroup, group);
    let placed = 0;

    const tryPlace = (x: number, z: number, clusterId: number | null): boolean => {
      attempted += 1;
      const evaluation = evaluateBiomeCandidate(species, context, x, z);
      if (evaluation.rejection) {
        rejected += 1;
        return false;
      }
      for (const other of group) {
        const minimum = Math.max(species.minSpacing, other.spacing);
        const dx = x - other.x;
        const dz = z - other.z;
        if (dx * dx + dz * dz < minimum * minimum) {
          rejected += 1;
          return false;
        }
      }
      const scale = random.range(species.scaleRange[0], species.scaleRange[1]);
      const placement: BiomePlacement = Object.freeze({
        speciesId: species.id,
        templateId: species.templateId,
        regionId: species.regionId,
        layer: species.layer,
        category: species.category,
        spacingGroup: species.spacingGroup,
        spacing: species.minSpacing,
        x,
        y: evaluation.candidate.height + template.groundOffset * scale,
        z,
        terrainHeight: evaluation.candidate.height,
        shoreDistance: evaluation.candidate.shoreDistance,
        normal: Object.freeze([
          evaluation.candidate.normal.x,
          evaluation.candidate.normal.y,
          evaluation.candidate.normal.z,
        ] as [number, number, number]),
        rotationY: random.range(0, Math.PI * 2),
        scale,
        normalAlign: species.normalAlign,
        tint: random.range(species.tintRange[0], species.tintRange[1]),
        clusterId,
      });
      placements.push(placement);
      group.push(placement);
      placed += 1;
      return true;
    };

    if (species.cluster) {
      const cluster = species.cluster;
      const averageMembers = (cluster.minMembers + cluster.maxMembers) * 0.5;
      const targetClusters = Math.ceil(targetCount / averageMembers);
      const maxClusterAttempts = targetClusters * 18 + 30;
      let clusterAttempts = 0;
      while (placed < targetCount && clusterAttempts < maxClusterAttempts) {
        clusterAttempts += 1;
        const centerPoint = pointInRegionDisk(species, 0.94, random.range(0, Math.PI * 2), random.next());
        const centerEvaluation = evaluateBiomeCandidate(species, context, centerPoint.x, centerPoint.z);
        if (centerEvaluation.rejection) continue;
        const clusterId = clusterSequence;
        clusterSequence += 1;
        const memberTarget = Math.min(targetCount - placed, random.integer(cluster.minMembers, cluster.maxMembers));
        let membersPlaced = 0;
        let memberAttempts = 0;
        while (membersPlaced < memberTarget && memberAttempts < memberTarget * 10 + 8) {
          memberAttempts += 1;
          const angle = random.range(0, Math.PI * 2);
          const distance = cluster.radius * Math.pow(random.next(), 0.72);
          const x = centerPoint.x + Math.cos(angle) * distance;
          const z = centerPoint.z + Math.sin(angle) * distance;
          if (tryPlace(x, z, clusterId)) membersPlaced += 1;
        }
      }
    } else {
      const maxAttempts = targetCount * 32 + 90;
      let attempts = 0;
      while (placed < targetCount && attempts < maxAttempts) {
        attempts += 1;
        const point = pointInRegionDisk(species, 0.95, random.range(0, Math.PI * 2), random.next());
        tryPlace(point.x, point.z, null);
      }
    }
  }

  return Object.freeze({
    placements: Object.freeze(placements),
    attempted,
    rejected,
  });
}
