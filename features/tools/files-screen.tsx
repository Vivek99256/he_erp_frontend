'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, ExternalLink, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { addFile, downloadFile, fetchFiles, removeFile, type Area, type FileRow } from '@/services/tools';
import { Loading, Table, Td } from '@/features/competency/shared';
import { RecordForm } from '@/features/talent/record-form';
import { saveBase64 } from '@/features/talent/save-file';
import { useRunAndReload } from '@/features/talent/use-run';

const ALL = 'all';
const WHO = [{ value: 'department', label: 'My department' }, { value: 'everyone', label: 'Everyone' }, { value: 'private', label: 'Only me' }];

/** My Department Documents, and the Sales Kit (the same list, filed under a product). */
export function FilesScreen({ area }: { area: Area }) {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'tools', area], queryFn: () => fetchFiles(area), enabled: ready });
  const run = useRunAndReload(['tools']);
  const [search, setSearch] = React.useState('');
  const [group, setGroup] = React.useState(ALL);
  const [adding, setAdding] = React.useState(false);
  const [removing, setRemoving] = React.useState<FileRow | null>(null);
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  const kit = area === 'sales-kit';
  const { rows, departments, products, my_department_id } = q.data;
  const groupName = (r: FileRow) => (kit ? products.find((p) => p.id === r.product_id)?.name : r.folder) ?? '';
  const groups = Array.from(new Set(rows.map(groupName).filter(Boolean))).sort();
  const shown = rows.filter((r) => (group === ALL || groupName(r) === group) && `${r.title} ${r.file_name ?? ''} ${r.owner}`.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
        <div className="min-w-52 flex-1"><Input aria-label="Search files" leading={<Search aria-hidden />} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" /></div>
        <Select className="w-48" aria-label={kit ? 'Product' : 'Folder'} value={group} onValueChange={setGroup} options={[{ value: ALL, label: kit ? 'All products' : 'All folders' }, ...groups.map((g) => ({ value: g, label: g }))]} />
        <Button onClick={() => setAdding(true)}><Plus />Add</Button>
      </div>
      {!shown.length ? <EmptyState title="Nothing here yet" description="" /> : (
        <Table head={['Title', kit ? 'Product' : 'Folder', 'Added by', 'Date', 'Who can see', 'Actions']}>
          {shown.map((r) => (
            <tr key={r.id}>
              <Td className="font-medium text-navy">{r.title}<span className="block text-support font-normal text-text-secondary">{r.file_name ?? r.url}</span></Td>
              <Td>{groupName(r) || '-'}</Td>
              <Td>{r.owner}</Td>
              <Td>{r.document_date ? fmtDate(r.document_date) : '-'}</Td>
              <Td>{kit ? 'Everyone' : WHO.find((w) => w.value === r.visibility)?.label}</Td>
              <Td className="whitespace-nowrap">
                {r.file_name && <Button variant="ghost" size="icon-sm" aria-label={`Download ${r.title}`} onClick={() => run(async () => { saveBase64(await downloadFile(area, r.id)); return { message: 'Downloaded.' }; })}><Download /></Button>}
                {r.url && <Button variant="ghost" size="icon-sm" aria-label={`Open ${r.title}`} onClick={() => window.open(r.url!, '_blank', 'noopener,noreferrer')}><ExternalLink /></Button>}
                {r.mine && <Button variant="ghost" size="icon-sm" aria-label={`Delete ${r.title}`} onClick={() => setRemoving(r)}><Trash2 /></Button>}
              </Td>
            </tr>
          ))}
        </Table>
      )}
      {adding && (
        <RecordForm title="Add a file or a link" description="A file may be at most 5 MB." onClose={() => setAdding(false)}
          initial={kit ? undefined : { visibility: 'department', department_id: my_department_id }}
          fields={[
            { key: 'title', label: 'Title', required: true },
            ...(kit ? [{ key: 'product_id', label: 'Product', type: 'select' as const, options: products.map((p) => ({ value: String(p.id), label: p.name })) }]
              : [{ key: 'folder', label: 'Folder' }, { key: 'department_id', label: 'Department', type: 'select' as const, options: departments.map((d) => ({ value: String(d.id), label: d.name })) },
                { key: 'visibility', label: 'Who can see it', type: 'select' as const, options: WHO }]),
            { key: 'document_date', label: 'Date', type: 'date' },
            { key: 'file', label: 'File', type: 'file', accept: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.txt,.csv,.mp4' },
            { key: 'url', label: 'Or a web address (https)', type: 'url' },
          ]}
          onSave={(values) => run(async () => addFile(area, await values()))} />
      )}
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title="Delete this file?" description={removing?.title ?? ''} confirmLabel="Delete" destructive
        onConfirm={async () => { if (removing && await run(() => removeFile(area, removing.id))) setRemoving(null); }} />
    </Card>
  );
}
