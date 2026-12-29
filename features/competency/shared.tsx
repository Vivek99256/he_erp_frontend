'use client';
import * as React from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';

/** Small pieces shared by the People & Competency screens. */
export const Loading = () => <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>;

export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[44rem] text-left text-sm">
        <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
          <tr>{head.map((h, i) => <th key={i} className="px-4 py-2.5">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}
export const Td = ({ children, className }: { children: React.ReactNode; className?: string }) => <td className={`px-4 py-2.5 align-top ${className ?? ''}`}>{children}</td>;

export interface Pickable { id: number; name: string; employee_no: string | null; department: string | null; jobrole: string | null }
const ALL = 'all';

/** Choose staff, with search, department filter and select-all. `footer` adds fields above the buttons. */
export function PeoplePicker({ title, description, people, loading, footer, onSave, onClose }: {
  title: string; description: string; people: Pickable[]; loading?: boolean; footer?: React.ReactNode; onSave: (ids: number[]) => Promise<void>; onClose: () => void;
}) {
  const [search, setSearch] = React.useState('');
  const [department, setDepartment] = React.useState(ALL);
  const [picked, setPicked] = React.useState<Set<number>>(new Set());
  const [saving, setSaving] = React.useState(false);
  const shown = people.filter((p) => (department === ALL || p.department === department) && `${p.name} ${p.employee_no ?? ''} ${p.jobrole ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()));
  const departments = Array.from(new Set(people.map((p) => p.department).filter(Boolean) as string[])).sort();
  const toggle = (ids: number[], on: boolean) => setPicked((s) => { const next = new Set(s); ids.forEach((i) => (on ? next.add(i) : next.delete(i))); return next; });
  const save = async () => { setSaving(true); try { await onSave([...picked]); } finally { setSaving(false); } };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={title} description={description}>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input aria-label="Search staff" leading={<Search aria-hidden />} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, number or role" />
            <Select aria-label="Department" value={department} onValueChange={setDepartment} options={[{ value: ALL, label: 'All departments' }, ...departments.map((v) => ({ value: v, label: v }))]} />
          </div>
          {loading ? <Loading /> : (
            <div className="max-h-72 divide-y divide-border overflow-y-auto rounded-control border border-border text-sm">
              <label className="flex items-center gap-2 px-3 py-2 font-medium"><input type="checkbox" checked={shown.length > 0 && shown.every((p) => picked.has(p.id))} disabled={!shown.length} onChange={(e) => toggle(shown.map((p) => p.id), e.target.checked)} />Select all shown ({shown.length})</label>
              {shown.map((p) => (
                <label key={p.id} className="flex items-center gap-2 px-3 py-2">
                  <input type="checkbox" checked={picked.has(p.id)} onChange={(e) => toggle([p.id], e.target.checked)} />
                  <span><span className="text-navy">{p.name}</span><span className="block text-support text-text-secondary">{[p.employee_no, p.jobrole, p.department].filter(Boolean).join(' · ')}</span></span>
                </label>
              ))}
            </div>
          )}
          {footer}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button disabled={!picked.size} loading={saving} onClick={save}>Add {picked.size || ''} people</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
