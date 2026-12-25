'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CircleDashed, Palette, Pencil, RotateCcw, Save } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { fmtInt } from '@/lib/mock/gen';
import {
  fetchDashboardBoxes, fetchLanguageLabels, fetchLanguageMenus, fetchMobileMenu, resetLanguage, saveDashboardBoxes, saveLanguage, saveMobileGroup, saveMobileTile,
  type MobileGroup, type MobileProfile, type MobileTile,
} from '@/services/account-tools';
import { toast } from '@/stores/toast-store';
import { FormDialog } from '@/features/exam/common';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';

// ───────────────────────────── Language setting ─────────────────────────────

export function LanguageScreen() {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const [menuId, setMenuId] = React.useState('');
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const menus = useQuery({ queryKey: ['live', 'lang-menus', institute_id], queryFn: fetchLanguageMenus, enabled: ready, staleTime: 0 });
  const q = useQuery({ queryKey: ['live', 'lang-labels', institute_id, menuId], queryFn: () => fetchLanguageLabels(Number(menuId)), enabled: ready && !!menuId, staleTime: 0, retry: false });
  const labels = React.useMemo(() => q.data ?? [], [q.data]);
  React.useEffect(() => { setValues(Object.fromEntries(labels.map((l) => [l.string, l.value]))); }, [labels]);
  const dirty = labels.filter((l) => (values[l.string] ?? l.value) !== l.value);
  const refresh = () => { qc.invalidateQueries({ queryKey: ['live', 'lang-labels'] }); qc.invalidateQueries({ queryKey: ['live', 'lang-menus'] }); };

  const save = async () => {
    setSaving(true);
    try { const res = await saveLanguage(Number(menuId), Object.fromEntries(dirty.map((l) => [l.string, values[l.string].trim()]))); toast.success('Labels saved', res.message); refresh(); }
    catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };
  const reset = async () => {
    setSaving(true);
    try { const res = await resetLanguage(Number(menuId)); toast.success('Default labels', res.message); refresh(); }
    catch (err) { toast.error('Not reset', (err as Error).message); } finally { setSaving(false); }
  };
  const customised = labels.some((l) => l.customised);

  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm text-text-secondary">Rename the words an institute uses, for example Semester instead of Standard. Choose a page, change the labels you want, and save. Only labels that differ from the default are stored for this institute.</p>
      <Alert variant="info" title="Where the labels apply">The labels are stored for this institute. Add student (house, father name, mobile) and Fees collect (student, class) of the new web use these labels; the rest of the new web keeps its own words, and the old ERP reads them all.</Alert>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Page" required>{(a) => <Select id={a.id} value={menuId} onValueChange={setMenuId} placeholder="Choose a page" options={(menus.data ?? []).map((m) => ({ value: String(m.menu_id), label: `${m.menu}${m.customised ? ` (${m.customised} changed)` : ''}` }))} />}</Field>
      </div>
      {menus.error && <ErrorState description={(menus.error as Error).message} onRetry={() => menus.refetch()} />}
      {!menuId ? <Card><EmptyState title="Choose a page" description="Its labels are listed with the default word beside each." /></Card> : q.isLoading ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : (
        <>
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className={`${TABLE} min-w-[36rem]`}>
                <thead className={HEAD}><tr><th className={TH}>Default word</th><th className={TH}>Your word</th><th className={TH}>State</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {labels.map((l) => {
                    const v = values[l.string] ?? l.value;
                    return (
                      <tr key={l.string}>
                        <td className={TD}>{l.default}</td>
                        <td className={TD}><Input aria-label={`Your word for ${l.default}`} maxLength={100} value={v} onChange={(e) => setValues((s) => ({ ...s, [l.string]: e.target.value }))} /></td>
                        <td className={TD}>{v.trim() !== l.default ? <Badge variant="info"><Pencil className="size-3" aria-hidden />Changed</Badge> : <Badge variant="neutral"><CircleDashed className="size-3" aria-hidden />Default</Badge>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" disabled={!customised || saving} onClick={reset}><RotateCcw className="size-3.5" />Use the default words</Button>
            <Button type="button" disabled={!dirty.length || saving} onClick={save}><Save className="size-3.5" />{saving ? 'Saving' : 'Save labels'}</Button>
          </div>
        </>
      )}
    </div>
  );
}

// ───────────────────────────── Mobile app menu rights ─────────────────────────────

export function MobileMenuScreen() {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const [profile, setProfile] = React.useState<MobileProfile>('Admin');
  const [tile, setTile] = React.useState<MobileTile | null>(null);
  const [group, setGroup] = React.useState<MobileGroup | null>(null);
  const [busy, setBusy] = React.useState<number | null>(null);
  const q = useQuery({ queryKey: ['live', 'mobile-menu', institute_id, profile], queryFn: () => fetchMobileMenu(profile), enabled: ready, staleTime: 0, retry: false });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'mobile-menu'] });
  const groups = q.data ?? [];
  const total = groups.reduce((n, g) => n + g.tiles.length, 0);
  const active = groups.reduce((n, g) => n + g.tiles.filter((t) => t.active).length, 0);

  const toggle = async (t: MobileTile, on: boolean) => {
    setBusy(t.id);
    try { await saveMobileTile(t.id, { profile, title: t.title, sort_order: t.sort_order, active: on }); refresh(); }
    catch (err) { toast.error('Not saved', (err as Error).message); } finally { setBusy(null); }
  };

  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm text-text-secondary">Choose the tiles the mobile app shows on its home screen for each profile. Tiles sit under a heading; switch a tile off to hide it, or edit its title and order.</p>
      <Tabs value={profile} onValueChange={(v) => setProfile(v as MobileProfile)}>
        <TabsList><TabsTrigger value="Admin">Admin</TabsTrigger><TabsTrigger value="Teacher">Teacher</TabsTrigger><TabsTrigger value="Student">Student</TabsTrigger></TabsList>
      </Tabs>
      {q.isLoading || !ready ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : groups.length === 0 ? (
        <Card><EmptyState title="No tiles for this profile" description="The mobile home screen has not been set up for this profile in this institute." /></Card>
      ) : (
        <>
          <p className="text-support text-text-secondary">{fmtInt(active)} of {fmtInt(total)} tiles are on.</p>
          {groups.map((g) => (
            <Card key={g.main_title} className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-4 py-2.5">
                <span className="inline-flex items-center gap-2 font-semibold text-navy">
                  <span className="inline-block size-3 rounded-full border border-border" style={{ backgroundColor: g.color || undefined }} aria-hidden />{g.main_title}
                  <span className="text-support font-normal text-text-secondary">order {g.sort_order} · {g.tiles.length} tiles</span>
                </span>
                <Button size="sm" variant="ghost" onClick={() => setGroup(g)}><Palette className="size-3.5" />Edit heading</Button>
              </div>
              <div className="overflow-x-auto">
                <table className={`${TABLE} min-w-[34rem]`}>
                  <thead className={HEAD}><tr><th className={TH}>Tile</th><th className={`${TH} w-24 text-right`}>Order</th><th className={`${TH} w-32`}>Shown</th><th className={`${TH} w-20 text-right`}>Edit</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {g.tiles.map((t) => (
                      <tr key={t.id} className="hover:bg-background/60">
                        <td className={TD}><span className="inline-flex items-center gap-2">{t.icon && /^https?:/i.test(t.icon) && <img src={t.icon} alt="" className="size-5 object-contain" loading="lazy" />}{t.title}</span></td>
                        <td className={`${TD} text-right`}>{t.sort_order}</td>
                        <td className={TD}>
                          <label className="inline-flex items-center gap-2"><Checkbox aria-label={`Show ${t.title}`} disabled={busy === t.id} checked={t.active} onCheckedChange={(v) => toggle(t, v === true)} />
                            {t.active ? <Badge variant="success"><CheckCircle2 className="size-3" aria-hidden />On</Badge> : <Badge variant="neutral"><CircleDashed className="size-3" aria-hidden />Off</Badge>}</label>
                        </td>
                        <td className={`${TD} text-right`}><Button size="sm" variant="ghost" aria-label={`Edit ${t.title}`} onClick={() => setTile(t)}><Pencil className="size-3.5" /></Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ))}
        </>
      )}
      {tile && <TileDialog profile={profile} tile={tile} onClose={() => setTile(null)} onSaved={() => { setTile(null); refresh(); }} />}
      {group && <GroupDialog profile={profile} group={group} onClose={() => setGroup(null)} onSaved={() => { setGroup(null); refresh(); }} />}
    </div>
  );
}

function TileDialog({ profile, tile, onClose, onSaved }: { profile: MobileProfile; tile: MobileTile; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = React.useState(tile.title);
  const [icon, setIcon] = React.useState(tile.icon ?? '');
  const [sort, setSort] = React.useState(String(tile.sort_order));
  const [active, setActive] = React.useState(tile.active);
  const [saving, setSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!title.trim()) bad.title = 'Enter the title.';
    const n = Number(sort);
    if (sort.trim() === '' || !Number.isInteger(n) || n < 0 || n > 9999) bad.sort = 'Enter an order from 0 to 9999.';
    if (icon.trim() && !/^https?:\/\/\S+$/i.test(icon.trim())) bad.icon = 'Enter a web address starting with http:// or https://.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try { const res = await saveMobileTile(tile.id, { profile, title: title.trim(), icon: icon.trim() || undefined, sort_order: n, active }); toast.success('Tile updated', res.message); onSaved(); }
    catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };
  return (
    <FormDialog open title="Edit tile" onClose={onClose} onSubmit={submit} saving={saving}>
      <Field label="Title" required error={errors.title}>{(a) => <Input {...a} maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
      <Field label="Order" required error={errors.sort}>{(a) => <Input {...a} type="number" inputMode="numeric" min={0} max={9999} value={sort} onChange={(e) => setSort(e.target.value)} />}</Field>
      <Field label="Icon address" error={errors.icon} helper="Leave as it is to keep the current icon">{(a) => <Input {...a} value={icon} onChange={(e) => setIcon(e.target.value)} />}</Field>
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={active} onCheckedChange={(v) => setActive(v === true)} />Show this tile in the app</label>
    </FormDialog>
  );
}

function GroupDialog({ profile, group, onClose, onSaved }: { profile: MobileProfile; group: MobileGroup; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = React.useState(group.main_title);
  const [color, setColor] = React.useState(group.color ?? '');
  const [sort, setSort] = React.useState(String(group.sort_order));
  const [saving, setSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!title.trim()) bad.title = 'Enter the heading.';
    const n = Number(sort);
    if (sort.trim() === '' || !Number.isInteger(n) || n < 0 || n > 9999) bad.sort = 'Enter an order from 0 to 9999.';
    if (color.trim() && !/^#[0-9a-fA-F]{6}$/.test(color.trim())) bad.color = 'Enter a colour like #518cbe.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try { const res = await saveMobileGroup({ profile, main_title: group.main_title, new_title: title.trim(), color: color.trim() || undefined, sort_order: n }); toast.success('Heading updated', res.message); onSaved(); }
    catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };
  return (
    <FormDialog open title="Edit heading" onClose={onClose} onSubmit={submit} saving={saving}>
      <p className="text-support text-text-secondary">Applies to all {group.tiles.length} tiles under this heading.</p>
      <Field label="Heading" required error={errors.title}>{(a) => <Input {...a} maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
      <Field label="Colour" error={errors.color} helper="Six-digit code such as #518cbe">{(a) => <Input {...a} maxLength={7} value={color} onChange={(e) => setColor(e.target.value)} />}</Field>
      <Field label="Order" required error={errors.sort}>{(a) => <Input {...a} type="number" inputMode="numeric" min={0} max={9999} value={sort} onChange={(e) => setSort(e.target.value)} />}</Field>
    </FormDialog>
  );
}

// ───────────────────────────── Dashboard setting ─────────────────────────────

export function DashboardSettingScreen() {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const q = useQuery({ queryKey: ['live', 'dash-boxes', institute_id], queryFn: fetchDashboardBoxes, enabled: ready, staleTime: 0 });
  const [picked, setPicked] = React.useState<number[]>([]);
  const [saving, setSaving] = React.useState(false);
  const boxes = React.useMemo(() => q.data ?? [], [q.data]);
  React.useEffect(() => { setPicked(boxes.filter((b) => b.selected).map((b) => b.menu_id)); }, [boxes]);
  const base = boxes.filter((b) => b.selected).map((b) => b.menu_id).sort().join(',');
  const dirty = [...picked].sort().join(',') !== base;

  const save = async () => {
    setSaving(true);
    try { const res = await saveDashboardBoxes(picked); toast.success('Dashboard saved', res.message); qc.invalidateQueries({ queryKey: ['live', 'dash-boxes'] }); }
    catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm text-text-secondary">Choose the boxes you want on your own dashboard. Only boxes of pages you have the View right for are listed. The choice is yours alone.</p>
      {q.isLoading || !ready ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : boxes.length === 0 ? (
        <Card><EmptyState title="No dashboard boxes" description="None of the pages you can open offers a dashboard box." /></Card>
      ) : (
        <>
          <Card className="overflow-hidden">
            <table className={`${TABLE} min-w-[28rem]`}>
              <thead className={HEAD}><tr><th className={`${TH} w-12`}><span className="sr-only">Show</span></th><th className={TH}>Dashboard box</th><th className={TH}>From page</th></tr></thead>
              <tbody className="divide-y divide-border">
                {boxes.map((b) => (
                  <tr key={b.menu_id} className="hover:bg-background/60">
                    <td className={TD}><Checkbox aria-label={`Show ${b.box}`} checked={picked.includes(b.menu_id)} onCheckedChange={(v) => setPicked((p) => (v === true ? [...p, b.menu_id] : p.filter((x) => x !== b.menu_id)))} /></td>
                    <td className={`${TD} font-medium text-navy`}>{b.box}</td>
                    <td className={TD}>{b.page}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <div className="flex items-center justify-between gap-3">
            <p className="text-support text-text-secondary">{fmtInt(picked.length)} of {fmtInt(boxes.length)} boxes chosen.</p>
            <Button type="button" disabled={!dirty || saving} onClick={save}><Save className="size-3.5" />{saving ? 'Saving' : 'Save'}</Button>
          </div>
        </>
      )}
    </div>
  );
}
