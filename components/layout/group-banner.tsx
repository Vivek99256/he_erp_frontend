'use client';
import { useQueryClient } from '@tanstack/react-query';
import { Network } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSession } from '@/hooks/use-session';
import { useUIStore } from '@/stores/ui-store';
import { toast } from '@/stores/toast-store';

/** "Viewing X as group admin" with a Return to group button (pattern from g2gv0 group-banner). */
export function GroupBanner() {
  const { data } = useSession(); const qc = useQueryClient();
  const { groupView, institutionId, setGroupView } = useUIStore();
  if (!data?.group?.isGroupAdmin || groupView || data.institutions.length < 2) return null;
  const inst = data.institutions.find((i) => i.id === institutionId);
  return (
    <div className="no-print border-b border-info/30 bg-info/5 px-4 py-2 md:px-6" role="status">
      <div className="mx-auto flex max-w-[137.5rem] flex-wrap items-center justify-between gap-2 text-sm text-info-fg">
        <span className="flex items-center gap-2"><Network className="size-4 shrink-0" aria-hidden />Viewing <strong>{inst?.name ?? 'this institute'}</strong> as group admin of {data.group.name}.</span>
        <Button size="sm" variant="outline" onClick={() => { setGroupView(true); qc.clear(); toast.info('Back to the whole group'); }}>Return to group</Button>
      </div>
    </div>
  );
}
