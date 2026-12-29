import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

// Every colour resolves to a CSS variable injected from config/design-tokens.ts.
const c = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: ['selector', "[data-theme='dark']"],
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './features/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: c('navy'),
        // Names used by the document screens ported from LMS-K12, mapped to the HE theme.
        card: c('surface'),
        popover: c('surface'),
        muted: { DEFAULT: c('primary-soft'), foreground: c('text-muted') },
        accent: { DEFAULT: c('primary-soft'), foreground: c('foreground') },
        secondary: { DEFAULT: c('primary-soft'), foreground: c('foreground') },
        destructive: c('danger'),
        background: c('background'),
        surface: c('surface'),
        border: c('border'),
        input: c('border'),
        ring: c('primary'),
        foreground: c('foreground'),
        'text-secondary': c('text-secondary'),
        'text-muted': c('text-muted'),
        subtle: c('text-subtle'),
        primary: { DEFAULT: c('primary'), hover: c('primary-hover'), soft: c('primary-soft'), foreground: c('on-primary') },
        sky: { DEFAULT: c('sky') },
        success: { DEFAULT: c('success'), fg: c('success-fg') },
        warning: { DEFAULT: c('warning'), fg: c('warning-fg') },
        danger: { DEFAULT: c('danger'), fg: c('danger-fg') },
        info: { DEFAULT: c('info'), fg: c('info-fg') },
      },
      fontFamily: { sans: ['var(--font-inter)', 'system-ui', 'sans-serif'], display: ['var(--font-jakarta)', 'var(--font-inter)', 'sans-serif'] },
      fontSize: {
        'page': ['1.875rem', { lineHeight: '2.25rem', fontWeight: '700' }],
        'section': ['1.25rem', { lineHeight: '1.75rem', fontWeight: '600' }],
        'card-title': ['1rem', { lineHeight: '1.5rem', fontWeight: '600' }],
        'kpi': ['2rem', { lineHeight: '2.5rem', fontWeight: '700' }],
        'nav': ['0.8125rem', { lineHeight: '1.25rem', fontWeight: '600' }],
        'support': ['0.75rem', { lineHeight: '1.125rem' }],
      },
      spacing: { '4.5': '1.125rem' },
      borderRadius: { control: '8px', card: '16px', dialog: '20px' },
      boxShadow: {
        card: '0 1px 2px rgb(20 44 84 / 0.04), 0 1px 3px rgb(20 44 84 / 0.04)',
        raised: '0 2px 4px rgb(20 44 84 / 0.04), 0 8px 16px -4px rgb(20 44 84 / 0.08)',
        overlay: '0 4px 8px rgb(20 44 84 / 0.05), 0 16px 40px -8px rgb(20 44 84 / 0.18)',
      },
      transitionDuration: { btn: '150ms', nav: '180ms', card: '200ms', modal: '200ms' },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: { shimmer: 'shimmer 1.6s infinite' },
    },
  },
  plugins: [animate],
};
export default config;
