export const REGION_IDS = [
  'welcome-village',
  'blossom-meadows',
  'whispering-woods',
  'coral-coast',
  'cloudberry-peaks',
  'starlight-gardens',
] as const;

export type RegionId = (typeof REGION_IDS)[number];

export interface RegionDescriptor {
  readonly id: RegionId;
  readonly displayName: string;
  readonly designIntent: string;
  readonly paletteAnchors: readonly string[];
  readonly productionMilestone: string;
}

/**
 * Architectural catalog only. M0 does not generate region terrain or content;
 * this typed data anchors the six-region plan for later world milestones.
 */
export const REGION_CATALOG: Readonly<Record<RegionId, RegionDescriptor>> = Object.freeze({
  'welcome-village': {
    id: 'welcome-village',
    displayName: 'Welcome Village',
    designIntent: 'A warm storybook hamlet that teaches movement, friendship, and island life.',
    paletteAnchors: ['#ffd0b3', '#ffb7d2', '#b8f2d8'],
    productionMilestone: 'M5',
  },
  'blossom-meadows': {
    id: 'blossom-meadows',
    displayName: 'Blossom Meadows',
    designIntent: 'Rolling flower fields and breezy picnic paths for gardening and collection.',
    paletteAnchors: ['#ffd6e8', '#fff1c7', '#bfe8b8'],
    productionMilestone: 'M4+',
  },
  'whispering-woods': {
    id: 'whispering-woods',
    displayName: 'Whispering Woods',
    designIntent: 'Layered canopy clearings, firefly glades, and quiet foraging mysteries.',
    paletteAnchors: ['#9fd8c4', '#c7b8ff', '#ffe8a8'],
    productionMilestone: 'M4+',
  },
  'coral-coast': {
    id: 'coral-coast',
    displayName: 'Coral Coast',
    designIntent: 'Sun-washed tide pools and a breezy harbor built around fishing and sea stories.',
    paletteAnchors: ['#aee8f5', '#ffad9c', '#ffe2b8'],
    productionMilestone: 'M4+',
  },
  'cloudberry-peaks': {
    id: 'cloudberry-peaks',
    displayName: 'Cloudberry Peaks',
    designIntent: 'Soft alpine terraces, berry patches, and panoramic lookout points.',
    paletteAnchors: ['#d9c8ff', '#ffd3dc', '#f4f7ff'],
    productionMilestone: 'M4+',
  },
  'starlight-gardens': {
    id: 'starlight-gardens',
    displayName: 'Starlight Gardens',
    designIntent: 'A luminous evening sanctuary for rare blooms, wishes, and late-game discovery.',
    paletteAnchors: ['#a9b8ff', '#e3b8ff', '#ffe9a8'],
    productionMilestone: 'M4+',
  },
});
