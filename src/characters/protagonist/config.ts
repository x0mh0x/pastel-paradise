export interface ProtagonistPalette {
  readonly skin: string;
  readonly skinLight: string;
  readonly skinWarm: string;
  readonly skinShadow: string;
  readonly blush: string;
  readonly freckle: string;
  readonly lip: string;
  readonly lipLight: string;
  readonly hairDeep: string;
  readonly hair: string;
  readonly hairMid: string;
  readonly hairLight: string;
  readonly brow: string;
  readonly lash: string;
  readonly eyeWhite: string;
  readonly irisCenter: string;
  readonly irisMid: string;
  readonly irisEdge: string;
  readonly pupil: string;
  readonly coral: string;
  readonly coralLight: string;
  readonly coralDark: string;
  readonly cream: string;
  readonly creamLight: string;
  readonly creamShadow: string;
  readonly teal: string;
  readonly tealLight: string;
  readonly tealDark: string;
  readonly ribbon: string;
  readonly ribbonLight: string;
  readonly leather: string;
  readonly leatherLight: string;
  readonly leatherDark: string;
  readonly sole: string;
  readonly metal: string;
  readonly sock: string;
}

export interface ProtagonistConfig {
  readonly palette: ProtagonistPalette;
  readonly freckles: boolean;
}

/**
 * Original protagonist "Mira Sunwake": berry-rose hair, sea-glass eyes,
 * coral petal vest, cream blouse, seafoam ribbon/skirt, and chestnut boots.
 */
export const MIRA_PALETTE: Readonly<ProtagonistPalette> = Object.freeze({
  skin: '#ffcfb3',
  skinLight: '#ffe2cd',
  skinWarm: '#f1a991',
  skinShadow: '#d78b7e',
  blush: '#ff90a8',
  freckle: '#d1907b',
  lip: '#b94f65',
  lipLight: '#e17f91',
  hairDeep: '#42213b',
  hair: '#633253',
  hairMid: '#844266',
  hairLight: '#b25d85',
  brow: '#5a2d48',
  lash: '#42243d',
  eyeWhite: '#fff7f0',
  irisCenter: '#ffe29a',
  irisMid: '#49bba3',
  irisEdge: '#1d6b75',
  pupil: '#21192b',
  coral: '#ef7d8d',
  coralLight: '#ff9da9',
  coralDark: '#cf5f75',
  cream: '#fff2dc',
  creamLight: '#fffaf0',
  creamShadow: '#efd4b7',
  teal: '#4aaeb0',
  tealLight: '#84dace',
  tealDark: '#2e858d',
  ribbon: '#5ac2b4',
  ribbonLight: '#a1ebdd',
  leather: '#b06d57',
  leatherLight: '#d89577',
  leatherDark: '#7b4a48',
  sole: '#573846',
  metal: '#f2c96b',
  sock: '#fff6e6',
});

export const protagonistDefaults: Readonly<ProtagonistConfig> = Object.freeze({
  palette: MIRA_PALETTE,
  freckles: true,
});
