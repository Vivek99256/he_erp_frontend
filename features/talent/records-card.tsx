'use client';
import * as React from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/states';
import { downloadCsv } from '@/features/competency/csv';
import { Table, Td } from '@/features/competency/shared';
import type { Run } from './interviews-tab';
import { RecordForm, type FormField } from './record-form';

/** category -> categories, status -> statuses. */
export const plural = (word: string) => (/[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : /(s|x|ch|sh)$/.test(word) ? `${word}es` : `${word}s`);

type Row = Record<string, string | number | boolean | null> & { id: number };

/** A searchable table of one kind of record, with its add, edit and delete. */
export function RecordsCard({ one, rows, columns, fields, run, save, remove, actions, initial }: {
  one: string; rows: Row[]; columns: [string, (r: Row) => React.ReactNode, (r: Row) => string][]; fields: FormField[]; run: Run;
  save: (id: number | null, body: Record<string, unknown>) => Promise<{ message: string }>; remove: (id: number) => Promise<{ message: string }>;
  actions?: (r: Row) => React.ReactNode; initial?: Record<string, unknown>;
}) {
  const [search, setSearch] = React.useState('');
  const [edit, setEdit] = React.useState<Row | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<Row | null>(null);
  const needle = search.trim().toLowerCase();
  const shown = rows.filter((r) => columns.some(([, , text]) => text(r).toLowerCase().includes(needle)));

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
        <div className="min-w-52 flex-1"><Input aria-label={`Search ${plural(one)}`} leading={<Search aria-hidden />} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" /></div>
        <Button variant="outline" disabled={!shown.length} onClick={() => downloadCsv(`${plural(one).replace(/\s+/g, '-')}.csv`, columns.map(([h]) => h), shown.map((r) => columns.map(([, , text]) => text(r))))}><Download />Export</Button>
        <Button onClick={() => setEdit('new')}><Plus />New {one}</Button>
      </div>
      {shown.length === 0 ? <EmptyState title={`No ${plural(one)}`} description="" />
        : (
          <Table head={[...columns.map(([h]) => h), 'Actions']}>
            {shown.slice(0, 500).map((r) => (
              <tr key={r.id}>
                {columns.map(([h, cell], i) => <Td key={h} className={i === 0 ? 'font-medium text-navy' : ''}>{cell(r)}</Td>)}
                <Td className="whitespace-nowrap">
                  {actions?.(r)}
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit ${one}`} onClick={() => setEdit(r)}><Pencil /></Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Delete ${one}`} onClick={() => setRemoving(r)}><Trash2 /></Button>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      {edit && <RecordForm title={`${edit === 'new' ? 'New' : 'Edit'} ${one}`} fields={fields} initial={edit === 'new' ? initial : edit} onClose={() => setEdit(null)}
        onSave={(values) => run(async () => save(edit === 'new' ? null : edit.id, await values()))} />}
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title={`Delete this ${one}?`} description={removing ? columns[0][2](removing) : ''} confirmLabel="Delete" destructive
        onConfirm={async () => { if (removing && await run(() => remove(removing.id))) setRemoving(null); }} />
    </Card>
  );
}
