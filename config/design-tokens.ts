/**
 * Single source of truth for design tokens.
 * Colours are injected as CSS variables (see lib/tokens-css.ts) and consumed through
 * semantic Tailwind tokens. Components never hardcode colours.
 */
export interface ColorToken { name: string; cssVar: string; hex: string; usage: string; tailwind: string }

export const colorTokens: ColorToken[] = [
  { name: 'Primary Navy', cssVar: 'navy', hex: '#142C54', usage: 'Headings, branding', tailwind: 'text-navy' },
  { name: 'Primary Blue', cssVar: 'primary', hex: '#2563EB', usage: 'Primary actions, active menus', tailwind: 'bg-primary' },
  { name: 'Primary Hover', cssVar: 'primary-hover', hex: '#1D4ED8', usage: 'Button hover', tailwind: 'bg-primary-hover' },
  { name: 'Sky Blue', cssVar: 'sky', hex: '#60A5FA', usage: 'Charts, secondary accents', tailwind: 'text-sky' },
  { name: 'Light Blue', cssVar: 'primary-soft', hex: '#E8F0FF', usage: 'Selected menu background', tailwind: 'bg-primary-soft' },
  { name: 'Background', cssVar: 'background', hex: '#F4F7FC', usage: 'Application background', tailwind: 'bg-background' },
  { name: 'Surface', cssVar: 'surface', hex: '#FFFFFF', usage: 'Cards, forms, header', tailwind: 'bg-surface' },
  { name: 'Border', cssVar: 'border', hex: '#E1E8F2', usage: 'Borders and dividers', tailwind: 'border-border' },
  { name: 'Primary Text', cssVar: 'foreground', hex: '#13233D', usage: 'Main text', tailwind: 'text-foreground' },
  { name: 'Secondary Text', cssVar: 'text-secondary', hex: '#64748B', usage: 'Supporting text', tailwind: 'text-text-secondary' },
  { name: 'Muted Text', cssVar: 'text-muted', hex: '#94A3B8', usage: 'Placeholder and metadata (non-essential)', tailwind: 'text-text-muted' },
  { name: 'Success', cssVar: 'success', hex: '#16A34A', usage: 'Successful operations', tailwind: 'bg-success' },
  { name: 'Warning', cssVar: 'warning', hex: '#D97706', usage: 'Pending and warning states', tailwind: 'bg-warning' },
  { name: 'Danger', cssVar: 'danger', hex: '#DC2626', usage: 'Errors and destructive actions', tailwind: 'bg-danger' },
  { name: 'Information', cssVar: 'info', hex: '#0284C7', usage: 'Informational messages', tailwind: 'bg-info' },
];

/**
 * Text-safe shades of the four status colours. The mandated status colours fail WCAG AA (4.5:1)
 * when used as small text on white or on their own tint, so status text uses these darker steps.
 */
export const statusTextTokens: ColorToken[] = [
  { name: 'Subtle text (on Background)', cssVar: 'text-subtle', hex: '#566479', usage: 'Secondary text placed on #F4F7FC (AA 5.3:1)', tailwind: 'text-subtle' },
  { name: 'Success text', cssVar: 'success-fg', hex: '#166534', usage: 'Status text on white / tint (AA)', tailwind: 'text-success-fg' },
  { name: 'Warning text', cssVar: 'warning-fg', hex: '#92400E', usage: 'Status text on white / tint (AA)', tailwind: 'text-warning-fg' },
  { name: 'Danger text', cssVar: 'danger-fg', hex: '#B91C1C', usage: 'Status text on white / tint (AA)', tailwind: 'text-danger-fg' },
  { name: 'Info text', cssVar: 'info-fg', hex: '#0369A1', usage: 'Status text on white / tint (AA)', tailwind: 'text-info-fg' },
];

/** Text and icons on the primary and status colours: white in both themes. */
export const onColorTokens: ColorToken[] = [
  { name: 'On primary', cssVar: 'on-primary', hex: '#FFFFFF', usage: 'Text on filled buttons', tailwind: 'text-primary-foreground' },
];

/** The same variables in the dark theme. A variable left out keeps its light value. */
export const darkColors: Record<string, string> = {
  navy: '#F5F5F5', primary: '#4C8DF6', 'primary-hover': '#3B7BE6', sky: '#7CB7FF', 'primary-soft': '#1F1F1F',
  background: '#000000', surface: '#111111', border: '#2A2A2A', foreground: '#E8E8E8',
  'text-secondary': '#A3A3A3', 'text-muted': '#767676', 'text-subtle': '#B4B4B4',
  success: '#22C55E', warning: '#F59E0B', danger: '#EF4444', info: '#38BDF8',
  'success-fg': '#86EFAC', 'warning-fg': '#FCD34D', 'danger-fg': '#FCA5A5', 'info-fg': '#7DD3FC',
};

export const spacingScale = [4, 8, 12, 16, 20, 24, 32, 40, 48, 64] as const;
export const radiusTokens = [
  { name: 'Input / Button / Nav tab', value: '8px', cls: 'rounded-control' },
  { name: 'Card', value: '16px', cls: 'rounded-card' },
  { name: 'Dialog', value: '20px', cls: 'rounded-dialog' },
  { name: 'Badge', value: 'full', cls: 'rounded-full' },
] as const;
export const shadowTokens = [
  { name: 'card', cls: 'shadow-card', usage: 'Resting cards' },
  { name: 'raised', cls: 'shadow-raised', usage: 'Hovered cards, popovers' },
  { name: 'overlay', cls: 'shadow-overlay', usage: 'Dialogs, drawers, command palette' },
] as const;
export const iconSizes = { navigation: 18, button: 16, card: 22, empty: 44 } as const;
export const motion = { button: 0.15, nav: 0.18, card: 0.2, modal: 0.2, page: 0.22 } as const;

/** Chart palette, ordered. Uses CSS variables so charts follow the tokens. */
export const chartColors = ['rgb(var(--primary))', 'rgb(var(--sky))', 'rgb(var(--navy))', 'rgb(var(--info))', 'rgb(var(--success))', 'rgb(var(--warning))'] as const;
