import { CatmullRomCurve3, Group, Vector3 } from 'three';
import { createSweepGeometry } from '../../geometry';
import { defineProceduralAsset, type ProceduralBuildContext } from '../../procedural/defineProceduralAsset';
import { MeshComposer } from '../../procedural/MeshComposer';
import { protagonistDefaults, type ProtagonistConfig } from './config';
import { buildHair } from './hair';
import { buildHead } from './head';
import { buildLimbs } from './limbs';
import { getProtagonistMaterial } from './materials';
import { buildOutfit } from './outfit';

export const PROTAGONIST_KIND = 'character.protagonist.mira-sunwake';

/**
 * M2 original protagonist "Mira Sunwake". Geometry only — no skeleton, skin
 * weights, or animation clips are created in this milestone.
 */
export const protagonistAsset = defineProceduralAsset<ProtagonistConfig>({
  kind: PROTAGONIST_KIND,
  displayName: 'Mira Sunwake',
  revision: 1,
  tags: ['character', 'protagonist', 'm2', 'procedural', 'hero'],
  defaultConfig: protagonistDefaults,
  build(config, context): Group {
    const palette = config.palette;
    const root = new Group();
    root.name = 'MiraSunwake';

    root.add(buildNeck(context, palette));
    root.add(buildOutfit(context, palette));

    const head = buildHead(context, palette, config);
    const headCenter = head.getObjectByName('Head.Center');
    if (!headCenter) throw new Error('Protagonist head is missing its center group.');
    headCenter.add(buildHair(context, palette));
    root.add(head);

    root.add(buildLimbs(context, palette));
    return root;
  },
});

function buildNeck(context: ProceduralBuildContext, palette: ProtagonistConfig['palette']): Group {
  const body = new Group();
  body.name = 'Body';
  const composer = new MeshComposer(context.resources);
  const curve = new CatmullRomCurve3(
    [
      new Vector3(0, 1.282, 0),
      new Vector3(0, 1.325, 0.004),
      new Vector3(0, 1.372, 0.004),
      new Vector3(0, 1.416, 0),
    ],
    false,
    'centripetal',
  );
  composer.add(
    createSweepGeometry(curve, {
      tubularSegments: 14,
      radialSegments: 16,
      radius: (t) => {
        if (t < 0.35) return 0.064 + (0.056 - 0.064) * (t / 0.35);
        if (t < 0.75) return 0.056;
        return 0.056 + (0.061 - 0.056) * ((t - 0.75) / 0.25);
      },
    }),
    getProtagonistMaterial(context, palette, 'skin'),
  );
  const neckGroup = composer.build('Body.Neck');
  const neckMesh = neckGroup.children[0];
  if (neckMesh) neckMesh.name = 'Body.Neck.Mesh';
  body.add(neckGroup);
  return body;
}
