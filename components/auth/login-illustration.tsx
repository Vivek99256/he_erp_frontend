/**
 * Login illustration: a dashboard card, a stack of books and a graduation cap on a soft blob.
 * Drawn in SVG with design tokens only (fill-primary, fill-navy ...). Pieces bob gently via `animate-float`.
 */
const float = (delay: number) => ({ style: { animationDelay: `${delay}s`, transformBox: 'fill-box' as const, transformOrigin: 'center' } });

export function LoginIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 440 400" role="img" aria-label="Illustration of a dashboard, books and a graduation cap" className={className}>
      {/* soft organic blob and rings */}
      <path d="M92 118C122 52 220 26 300 56c70 26 108 92 92 170-14 70-86 122-170 124-88 2-152-46-160-120-4-34 0-78 30-112Z" className="fill-primary-soft" />
      <path d="M130 140c22-42 90-64 150-44 54 18 80 64 70 116-10 54-60 90-122 90-66 0-110-34-112-84-1-30 4-56 14-78Z" className="fill-surface" opacity="0.7" />
      <circle cx="60" cy="86" r="22" className="fill-none stroke-sky" strokeWidth="2" opacity="0.6" />
      <circle cx="400" cy="300" r="16" className="fill-none stroke-sky" strokeWidth="2" opacity="0.6" />
      <circle cx="372" cy="70" r="7" className="fill-sky" opacity="0.7" />
      <circle cx="40" cy="250" r="6" className="fill-primary" opacity="0.5" />

      {/* ground shadow */}
      <ellipse cx="220" cy="352" rx="150" ry="14" className="fill-primary" opacity="0.12" />

      {/* dashboard card */}
      <g className="animate-float" {...float(0)}>
        <rect x="118" y="116" width="214" height="146" rx="16" className="fill-surface stroke-border" strokeWidth="2" />
        <rect x="118" y="116" width="214" height="30" rx="16" className="fill-navy" />
        <rect x="118" y="132" width="214" height="14" className="fill-navy" />
        <circle cx="136" cy="131" r="4" className="fill-sky" /><circle cx="150" cy="131" r="4" className="fill-primary-soft" /><circle cx="164" cy="131" r="4" className="fill-primary-soft" />
        <rect x="136" y="214" width="20" height="30" rx="4" className="fill-sky" /><rect x="166" y="196" width="20" height="48" rx="4" className="fill-primary" />
        <rect x="196" y="180" width="20" height="64" rx="4" className="fill-sky" /><rect x="226" y="166" width="20" height="78" rx="4" className="fill-primary" />
        <rect x="256" y="190" width="20" height="54" rx="4" className="fill-sky" /><rect x="286" y="156" width="20" height="88" rx="4" className="fill-navy" />
        <rect x="136" y="156" width="58" height="8" rx="4" className="fill-border" /><rect x="136" y="170" width="38" height="6" rx="3" className="fill-primary-soft" />
      </g>

      {/* stack of books */}
      <g className="animate-float" {...float(0.8)}>
        <rect x="64" y="300" width="132" height="22" rx="5" className="fill-navy" />
        <rect x="74" y="278" width="116" height="22" rx="5" className="fill-primary" />
        <rect x="58" y="256" width="124" height="22" rx="5" className="fill-sky" />
        <rect x="70" y="310" width="100" height="3" rx="1.5" className="fill-surface" opacity="0.7" />
        <rect x="84" y="288" width="86" height="3" rx="1.5" className="fill-surface" opacity="0.7" />
        <rect x="70" y="266" width="92" height="3" rx="1.5" className="fill-surface" opacity="0.8" />
      </g>

      {/* graduation cap */}
      <g className="animate-float" {...float(1.6)}>
        <polygon points="120,226 168,204 216,226 168,248" className="fill-navy" />
        <path d="M140 236v18c0 8 56 8 56 0v-18l-28 13Z" className="fill-primary" />
        <path d="M212 228v26" className="stroke-warning" strokeWidth="3" strokeLinecap="round" />
        <circle cx="212" cy="258" r="5" className="fill-warning" />
      </g>

      {/* calendar chip */}
      <g className="animate-float" {...float(2.4)}>
        <rect x="318" y="226" width="86" height="82" rx="14" className="fill-surface stroke-border" strokeWidth="2" />
        <rect x="318" y="226" width="86" height="24" rx="14" className="fill-primary" /><rect x="318" y="238" width="86" height="12" className="fill-primary" />
        {[0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => <circle key={`${r}${c}`} cx={334 + c * 20} cy={266 + r * 14} r="3.5" className={r === 1 && c === 2 ? 'fill-primary' : 'fill-primary-soft'} />))}
      </g>

      {/* success badge */}
      <g className="animate-float" {...float(3.2)}>
        <circle cx="338" cy="112" r="24" className="fill-success" />
        <path d="M326 112l8 8 15-17" className="fill-none stroke-surface" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
