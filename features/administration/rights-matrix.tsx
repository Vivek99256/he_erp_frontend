'use client';
import * as React from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { SearchInput } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { menuConfig } from '@/config/navigation';
import { can, mockRolePermissions, roleLabels } from '@/config/permissions';
import { MOCK_NOTICE } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import type { CustomProps } from '@/features/engine/types';
import type { RoleId } from '@/types';

type Right = 'view' | 'add' | 'edit' | 'delete';
type Rights = Record<Right, boolean>;
type RoleRights = Record<string, Rights>;
const COLS: { key: Right; label: string; action: string }[] = [{ key: 'view', label: 'View', action: 'view' }, { key: 'add', label: 'Add', action: 'create' }, { key: 'edit', label: 'Edit', action: 'edit' }, { key: 'delete', label: 'Delete', action: 'delete' }];

const modules = menuConfig.filter((m) => m.level === 1).map((m) => ({ id: m.id, label: m.label, subs: menuConfig.filter((s) => s.level === 2 && s.parentId === m.id) }));
const allSubs = modules.flatMap((m) => m.subs);
const ROLES = Object.keys(roleLabels) as RoleId[];

/** Default rights for a role, derived from the mock permission strings (area:action). In production these rows come from tblgroupwise_rights. */
function defaultsFor(role: RoleId): RoleRights {
  const granted = mockRolePermissions[role];
  const out: RoleRights = {};
  for (const s of allSubs) {
    const area = (s.permission ?? 'overview:view').split(':')[0];
    const [view, add, edit, del] = [can(granted, s.permission), can(granted, `${area}:create`), can(granted, `${area}:edit`), can(granted, `${area}:delete`)];
    out[s.id] = { view, add: add && view, edit: edit && view, delete: del && view };
  }
  return out;
}
const buildAll = () => Object.fromEntries(ROLES.map((r) => [r, defaultsFor(r)])) as Record<RoleId, RoleRights>;
const clone = (r: Record<RoleId, RoleRights>) => JSON.parse(JSON.stringify(r)) as Record<RoleId, RoleRights>;

const state = (vals: boolean[]): boolean | 'indeterminate' => (vals.every(Boolean) ? true : vals.some(Boolean) ? 'indeterminate' : false);

export function RightsMatrix({ label }: CustomProps) {
  const [role, setRole] = React.useState<RoleId>('college_admin');
  const [saved, setSaved] = React.useState(buildAll);
  const [rights, setRights] = React.useState(() => clone(buildAll()));
  const [q, setQ] = React.useState('');

  const current = rights[role]; const base = saved[role];
  const locked = role === 'super_admin';
  const dirty = allSubs.reduce((n, s) => n + COLS.filter((c) => current[s.id]?.[c.key] !== base[s.id]?.[c.key]).length, 0);
  const viewCount = allSubs.filter((s) => current[s.id]?.view).length;

  const set = (subIds: string[], key: Right, on: boolean) => setRights((all) => {
    const next = clone(all); const rr = next[role];
    for (const id of subIds) {
      const cell = rr[id]; if (!cell) continue;
      cell[key] = on;
      if (key === 'view' && !on) { cell.add = false; cell.edit = false; cell.delete = false; }
      if (key !== 'view' && on) cell.view = true;
    }
    return next;
  });
  const reset = () => setRights((all) => ({ ...all, [role]: clone(saved)[role] }));
  const save = () => { setSaved((s) => ({ ...s, [role]: clone(rights)[role] })); toast.success('Rights saved', `${dirty} ${dirty === 1 ? 'change' : 'changes'} for ${roleLabels[role]} (sample, nothing was stored)`); };

  const needle = q.trim().toLowerCase();
  const shown = modules.map((m) => ({ ...m, subs: m.subs.filter((s) => !needle || `${m.label} ${s.label}`.toLowerCase().includes(needle)) })).filter((m) => m.subs.length > 0);
  const colAll = (key: Right) => state(allSubs.map((s) => !!current[s.id]?.[key]));

  return (
    <>
      <PageHeader title={label} description="Choose a role, then set which menus it can view, add, edit and delete." actions={<>
        <Button variant="outline" onClick={reset} disabled={dirty === 0}><RotateCcw />Discard changes</Button>
        <Button onClick={save} disabled={dirty === 0 || locked}><Save />Save rights{dirty > 0 && ` (${dirty})`}</Button>
      </>} />
      <Alert variant="info" title="This matrix controls what people see, not what they may do" className="mb-4">
        Hiding a menu is a convenience. Laravel checks the rights in tblgroupwise_rights (and tblindividual_rights) on every request, so a hidden screen is still protected on the server.
      </Alert>

      <Card className="mb-4 p-4">
        <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,260px)_minmax(0,1fr)_auto]">
          <Field label="Role">{(a) => <Select {...a} value={role} onValueChange={(v) => setRole(v as RoleId)} options={ROLES.map((r) => ({ value: r, label: roleLabels[r] }))} />}</Field>
          <Field label="Find a menu">{(a) => <SearchInput {...a} value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder="Search modules and submenus" />}</Field>
          <p className="pb-2 text-sm text-text-secondary"><span className="tabular font-semibold text-navy">{viewCount}</span> of {allSubs.length} submenus visible</p>
        </div>
        {locked && <p className="mt-3 text-support text-text-secondary">Super Admin always has every right. It cannot be edited.</p>}
      </Card>

      <Card className="overflow-hidden">
        <div className="max-h-[70vh] overflow-auto">
          <table className="w-full min-w-[560px] border-separate border-spacing-0 text-sm">
            <caption className="sr-only">Rights for {roleLabels[role]}</caption>
            <thead>
              <tr className="text-left text-support text-text-secondary">
                <th scope="col" className="sticky left-0 top-0 z-20 border-b border-border bg-background px-4 py-3 font-medium">Menu</th>
                {COLS.map((c) => (
                  <th key={c.key} scope="col" className="sticky top-0 z-10 w-24 border-b border-border bg-background px-3 py-3 text-center font-medium">
                    <label className="inline-flex cursor-pointer items-center gap-2"><Checkbox disabled={locked} checked={colAll(c.key)} onCheckedChange={(v) => set(allSubs.map((s) => s.id), c.key, v === true)} aria-label={`${c.label} for all menus`} />{c.label}</label>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((m) => (
                <React.Fragment key={m.id}>
                  <tr className="bg-primary-soft/50">
                    <th scope="rowgroup" className="sticky left-0 z-10 border-b border-border bg-primary-soft px-4 py-2 text-left font-semibold text-navy">{m.label}</th>
                    {COLS.map((c) => (
                      <td key={c.key} className="border-b border-border bg-primary-soft/50 px-3 py-2 text-center">
                        <Checkbox disabled={locked} checked={state(m.subs.map((s) => !!current[s.id]?.[c.key]))} onCheckedChange={(v) => set(m.subs.map((s) => s.id), c.key, v === true)} aria-label={`${c.label} for all of ${m.label}`} />
                      </td>
                    ))}
                  </tr>
                  {m.subs.map((s) => (
                    <tr key={s.id} className="hover:bg-background/60">
                      <th scope="row" className="sticky left-0 border-b border-border bg-surface px-4 py-2 pl-8 text-left font-normal">
                        {s.label}{s.status && s.status !== 'ready' && <Badge variant="neutral" className="ml-2">{s.status === 'gap' ? 'No legacy module' : 'Preview'}</Badge>}
                      </th>
                      {COLS.map((c) => (
                        <td key={c.key} className="border-b border-border px-3 py-2 text-center">
                          <Checkbox disabled={locked} checked={!!current[s.id]?.[c.key]} onCheckedChange={(v) => set([s.id], c.key, v === true)} aria-label={`${c.label} ${s.label}`} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
              {shown.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-text-secondary">No menu matches "{q}".</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="mt-3 text-support text-text-secondary">Ticking Add, Edit or Delete also ticks View. Clearing View clears the other three. Source tables: tblmenumaster (menus), tblgroupwise_rights (rights per profile).</p>
      <p className="mt-1 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
