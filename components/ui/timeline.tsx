import { cn } from '@/lib/utils';
const dot = { success: 'bg-success', info: 'bg-info', warning: 'bg-warning', danger: 'bg-danger', primary: 'bg-primary' } as const;
export interface TimelineItem { id: string | number; title: string; detail?: string; time: string; tone?: keyof typeof dot }
export function Timeline({ items }: { items: TimelineItem[] }) {
  return (
    <ol className="relative space-y-4 border-l border-border pl-5">
      {items.map((i) => (
        <li key={i.id} className="relative">
          <span className={cn('absolute -left-[26px] top-1.5 size-2.5 rounded-full ring-4 ring-surface', dot[i.tone ?? 'primary'])} aria-hidden />
          <div className="flex items-baseline justify-between gap-2"><p className="text-sm font-medium text-foreground">{i.title}</p><time className="shrink-0 text-support text-text-secondary">{i.time}</time></div>
          {i.detail && <p className="text-support text-text-secondary">{i.detail}</p>}
        </li>
      ))}
    </ol>
  );
}
