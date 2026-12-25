'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { CornerDownLeft, Search } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { useMenu } from '@/hooks/use-menu';
import { categoryHref } from '@/lib/categories';
import { useUIStore } from '@/stores/ui-store';
import { cn } from '@/lib/utils';

/** Global menu search (Ctrl/Cmd + K). Searches only menu entries the current role may see. */
export function CommandPalette() {
  const open = useUIStore((s) => s.paletteOpen); const setOpen = useUIStore((s) => s.setPalette);
  const { items } = useMenu(); const router = useRouter();
  const [q, setQ] = React.useState(''); const [hi, setHi] = React.useState(0);
  const entries = React.useMemo(() => {
    const byId = new Map(items.map((i) => [i.id, i]));
    const parentIds = new Set(items.filter((i) => !i.masterOnly).map((i) => i.parentId).filter(Boolean));
    return items.filter((i) => i.level >= 2).map((i) => {
      const trail: string[] = []; let cur: typeof i | undefined = i;
      while (cur) { trail.unshift(cur.label); cur = cur.parentId ? byId.get(cur.parentId) : undefined; }
      const targetHref =
        !i.masterOnly && i.level === 3 && i.parentId
          ? categoryHref(i.parentId, 'operations', i.id)
          : !i.masterOnly && i.level === 2 && parentIds.has(i.id)
            ? categoryHref(i.id, 'operations')
            : i.href;
      return { item: i, href: targetHref, trail: (i.masterOnly || byId.get(trail.length ? i.id : '')?.masterOnly ? 'Masters / ' : '') + trail.join(' / ') };
    });
  }, [items]);
  const results = entries.filter((e) => e.trail.toLowerCase().includes(q.toLowerCase())).slice(0, 30);
  React.useEffect(() => { setHi(0); }, [q]);
  React.useEffect(() => { if (!open) setQ(''); }, [open]);
  const go = (href: string) => { setOpen(false); router.push(href); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(results.length - 1, h + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
    if (e.key === 'Enter' && results[hi]) go(results[hi].href);
  };
  React.useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(!useUIStore.getState().paletteOpen); } };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [setOpen]);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent title="Search menus" hideTitle size="md" className="top-[20%] -translate-y-0 p-0" onKeyDown={onKey}>
        <div className="-mx-6 -my-5">
          <div className="flex items-center gap-2 border-b border-border px-4"><Search className="size-4 text-text-secondary" aria-hidden />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search modules, menus and operations..." aria-label="Search menus" className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-text-muted" />
            <kbd className="rounded border border-border px-1.5 py-0.5 text-[0.6875rem] text-text-secondary">Esc</kbd></div>
          <ul role="listbox" aria-label="Results" className="max-h-80 overflow-y-auto p-2">
            {results.length === 0 && <li className="px-3 py-8 text-center text-sm text-text-secondary">No matching menus</li>}
            {results.map((r, i) => (
              <li key={r.item.id} role="option" aria-selected={i === hi} onMouseEnter={() => setHi(i)} onClick={() => go(r.href)} className={cn('flex cursor-pointer items-center justify-between gap-3 rounded-control px-3 py-2 text-sm', i === hi && 'bg-primary-soft text-primary')}>
                <span className="truncate">{r.trail}</span>{i === hi && <CornerDownLeft className="size-3.5 shrink-0" aria-hidden />}
              </li>
            ))}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}
