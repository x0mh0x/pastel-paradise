/**
 * Shared M0 color language. Production lighting will tune these values, but
 * every generator should draw from a named palette instead of ad-hoc colors.
 */
export const PASTEL_PALETTE = {
  cloud: '#fff8fb',
  cream: '#fff4dc',
  vanilla: '#ffe8b6',
  butter: '#ffd76f',
  peach: '#ffd0b3',
  coral: '#ffad9c',
  blush: '#ffb7d2',
  rose: '#f58db8',
  orchid: '#d9b8ff',
  lavender: '#c7b8ff',
  periwinkle: '#a9c8ff',
  sky: '#bfe4ff',
  aqua: '#aee8f5',
  mint: '#b8f2d8',
  seafoam: '#7dd8bd',
  ink: '#463d63',
} as const;

export type PastelColorName = keyof typeof PASTEL_PALETTE;
