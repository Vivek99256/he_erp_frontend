'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { deleteMyCertificate, fetchMyCertifications, saveMyCertificate, type Certificate } from '@/services/certifications';
import { toast } from '@/stores/toast-store';
import { CertificateForm, Chip } from './certification-form';
import { Loading, Table, Td } from './shared';

/** People & Competency > My Growth > My Certifications: the signed-in person's own certificates. */
export function MyCertificationsScreen() {
  const { ready } = useLive();
  const qc = useQueryClient();
  const record = useQuery({ queryKey: ['live', 'my-certifications'], queryFn: fetchMyCertifications, enabled: ready });
  const [edit, setEdit] = React.useState<Certificate | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<Certificate | null>(null);
  const d = record.data;
  const run = async (action: () => Promise<{ message: string }>) => {
    try { toast.success((await action()).message); qc.invalidateQueries({ queryKey: ['live', 'my-certifications'] }); return true; }
    catch (e) { toast.error((e as Error).message); return false; }
  };
  if (record.isError) return <Card><ErrorState description={(record.error as Error).message} onRetry={() => record.refetch()} /></Card>;
  if (!d) return <Card><Loading /></Card>;

  return (
    <div className="space-y-4">
      {d.requirements.length > 0 && (
        <Card className="p-4">
          <h2 className="mb-2 font-semibold text-navy">What my role requires</h2>
          <ul className="divide-y divide-border">
            {d.requirements.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span className="text-navy">{r.name}{r.is_mandatory && <Badge variant="neutral" className="ml-2">Required</Badge>}</span>
                <Badge variant={r.held ? 'success' : 'warning'}>{r.held ? 'Held' : 'Not held'}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-border p-3">
          <h2 className="font-semibold text-navy">My certificates</h2>
          <Button onClick={() => setEdit('new')}><Plus />Add certificate</Button>
        </div>
        {d.items.length === 0 ? <EmptyState title="No certificates yet" description="Add the certificates you hold. They are verified by your HR team." /> : (
          <Table head={['Certificate', 'Issued', 'Expiry', 'Status', 'Verification', 'Actions']}>
            {d.items.map((c) => (
              <tr key={c.id}>
                <Td><span className="font-medium text-navy">{c.name}</span><span className="block text-support text-text-secondary">{[c.issuing_body, c.credential_id].filter(Boolean).join(' · ')}</span></Td>
                <Td className="whitespace-nowrap">{c.issued_date ? fmtDate(c.issued_date) : '-'}</Td>
                <Td className="whitespace-nowrap">{c.expiry_date ? fmtDate(c.expiry_date) : 'No expiry'}</Td>
                <Td><Chip value={c.status} /></Td>
                <Td><Chip value={c.verification_status} /></Td>
                <Td className="whitespace-nowrap">
                  {c.link && <a href={c.link} target="_blank" rel="noreferrer" aria-label={`Open ${c.name}`} className="mr-1 inline-block align-middle text-primary"><ExternalLink className="size-4" /></a>}
                  {c.verification_status !== 'verified' && <>
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${c.name}`} onClick={() => setEdit(c)}><Pencil /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Remove ${c.name}`} onClick={() => setRemoving(c)}><Trash2 /></Button>
                  </>}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {edit && <CertificateForm certificate={edit === 'new' ? null : edit} requirements={d.requirements} onClose={() => setEdit(null)}
        onSave={(body) => run(() => saveMyCertificate(edit === 'new' ? null : edit.id, body))} />}
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title="Remove this certificate?" description={removing?.name ?? ''} confirmLabel="Remove" destructive
        onConfirm={async () => { if (removing && await run(() => deleteMyCertificate(removing.id))) setRemoving(null); }} />
    </div>
  );
}
