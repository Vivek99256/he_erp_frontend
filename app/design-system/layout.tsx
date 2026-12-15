import type { Metadata } from 'next';
import Link from 'next/link';
import { GraduationCap, ArrowUpRight } from 'lucide-react';

export const metadata: Metadata = { title: 'Design System' };
const sections = [['colors', 'Colors'], ['typography', 'Typography'], ['spacing', 'Spacing'], ['radius', 'Radius'], ['shadows', 'Shadows'], ['icons', 'Icons'], ['buttons', 'Buttons'], ['forms', 'Form controls'], ['cards', 'Cards'], ['tables', 'Data tables'], ['charts', 'Charts'], ['badges', 'Badges'], ['overlays', 'Overlays'], ['navigation', 'Navigation'], ['states', 'States'], ['responsive', 'Responsive']];

export default function DsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-border bg-surface shadow-card">
        <div className="mx-auto flex h-14 max-w-[1500px] items-center gap-3 px-4 md:px-6">
          <span className="flex size-9 items-center justify-center rounded-[10px] bg-navy text-primary-foreground"><GraduationCap className="size-5" aria-hidden /></span>
          <div className="leading-tight"><p className="font-display text-[15px] font-bold text-navy">Eduvanta Design System</p><p className="text-[11px] text-text-secondary">Internal reference - v1.0</p></div>
          <Link href="/overview/dashboard/executive" className="ml-auto flex items-center gap-1 rounded-control px-3 py-1.5 text-nav text-primary hover:bg-primary-soft">Open ERP<ArrowUpRight className="size-4" aria-hidden /></Link>
        </div>
        <nav aria-label="Design system sections" className="border-t border-border bg-surface"><div className="no-scrollbar mx-auto flex max-w-[1500px] gap-1 overflow-x-auto px-4 py-1.5 md:px-6">
          {sections.map(([id, label]) => <a key={id} href={`#${id}`} className="shrink-0 rounded-control px-3 py-1.5 text-nav text-text-secondary transition-colors duration-nav hover:bg-primary-soft hover:text-primary">{label}</a>)}
        </div></nav>
      </header>
      <main className="mx-auto max-w-[1500px] space-y-12 px-4 py-8 md:px-6">{children}</main>
    </div>
  );
}
