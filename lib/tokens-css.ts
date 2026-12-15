import { colorTokens, statusTextTokens } from '@/config/design-tokens';

const toChannels = (hex: string) => {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(' ');
};

/** Builds the :root block of colour variables from design-tokens.ts (RGB channels allow alpha modifiers). */
export const tokensCss = `:root{${[...colorTokens, ...statusTextTokens].map((t) => `--${t.cssVar}:${toChannels(t.hex)};`).join('')}}`;
