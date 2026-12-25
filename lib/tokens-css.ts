import { colorTokens, darkColors, onColorTokens, statusTextTokens } from '@/config/design-tokens';

const toChannels = (hex: string) => {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(' ');
};

const block = (colors: [string, string][]) => colors.map(([name, hex]) => `--${name}:${toChannels(hex)};`).join('');
const light = block([...colorTokens, ...statusTextTokens, ...onColorTokens].map((t) => [t.cssVar, t.hex]));

/**
 * Colour variables from design-tokens.ts (RGB channels allow alpha modifiers). Dark values apply on screen only, so print stays
 * on white; `.theme-paper` keeps a document preview light inside the dark theme.
 */
export const tokensCss = `:root{${light}}@media screen{:root[data-theme='dark']{color-scheme:dark;${block(Object.entries(darkColors))}}:root[data-theme='dark'] .theme-paper{color-scheme:light;${light}color:rgb(var(--foreground))}}`;
