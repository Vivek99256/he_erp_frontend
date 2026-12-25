'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { ChevronDown, ChevronRight, Info, Pencil, RotateCcw, Save, ShieldCheck, UserRound } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { SearchInput } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtInt } from '@/lib/mock/gen';
import { fetchProfileRights, fetchRightsProfiles, fetchRightsUsers, fetchUserRights, RIGHT_KEYS, saveProfileRights, saveUserRights, type RightKey, type RightsMenu } from '@/services/rights';
import { toast } from '@/stores/toast-store';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';

type Flags = Record<RightKey, boolean>;
type Node = RightsMenu & { depth: number; kids: Node[] };
const LABEL: Record<RightKey, string> = { view: 'View', add: 'Add', edit: 'Edit', delete: 'Delete' };
const flagsOf = (m: RightsMenu): Flags => ({ view: m.view, add: m.add, edit: m.edit, delete: m.delete });
const same = (a: Flags, b: Flags) => RIGHT_KEYS.every((k) => a[k] === b[k]);
const canSet = (m: RightsMenu, k: RightKey) => m[`can_${k}` as const];

/** Menu rows into a tree (an item whose parent is not in the list becomes a root); containers with no page below them are dropped. */
function buildTree(menus: RightsMenu[]): Node[] {
  const by = new Map<number, Node>();
  menus.forEach((m) => by.set(m.id, { ...m, depth: 0, kids: [] }));
  const roots: Node[] = [];
  by.forEach((n) => { const p = n.parent_id ? by.get(n.parent_id) : undefined; (p && p !== n ? p.kids : roots).push(n); });
  const prune = (n: Node, depth: number): boolean => {
    n.depth = depth;
    n.kids = n.kids.filter((k) => prune(k, depth + 1));
    return n.page || n.kids.length > 0;
  };
  return roots.filter((r) => prune(r, 0));
}
const flatten = (nodes: Node[], open: Set<number>, match: (n: Node) => boolean, out: Node[] = []): Node[] => {
  for (const n of nodes) {
    if (!match(n)) continue;
    out.push(n);
    if (n.kids.length && open.has(n.id)) flatten(n.kids, open, match, out);
  }
  return out;
};
const leaves = (n: Node): Node[] => (n.kids.length ? n.kids.flatMap(leaves) : [n]).filter((x) => x.page || !x.kids.length);

export function RightsLiveScreen() {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const tabParam = useSearchParams().get('tab');
  const [mode, setMode] = React.useState<'profile' | 'user'>(tabParam === 'user' ? 'user' : 'profile');
  React.useEffect(() => { if (tabParam === 'user' || tabParam === 'profile') setMode(tabParam); }, [tabParam]);
  const [profileId, setProfileId] = React.useState('');
  const [userProfile, setUserProfile] = React.useState('');
  const [userId, setUserId] = React.useState('');
  const [state, setState] = React.useState<Record<number, Flags>>({});
  const [open, setOpen] = React.useState<Set<number>>(new Set());
  const [search, setSearch] = React.useState('');
  const [onlyGiven, setOnlyGiven] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const profiles = useQuery({ queryKey: ['live', 'rights-profiles', institute_id], queryFn: fetchRightsProfiles, enabled: ready, staleTime: 0 });
  const users = useQuery({ queryKey: ['live', 'rights-users', institute_id, userProfile], queryFn: () => fetchRightsUsers({ profile_id: userProfile ? Number(userProfile) : undefined }), enabled: ready && mode === 'user', staleTime: 0 });
  const pq = useQuery({ queryKey: ['live', 'rights-profile', institute_id, profileId], queryFn: () => fetchProfileRights(Number(profileId)), enabled: ready && mode === 'profile' && !!profileId, staleTime: 0, retry: false });
  const uq = useQuery({ queryKey: ['live', 'rights-user', institute_id, userId], queryFn: () => fetchUserRights(Number(userId)), enabled: ready && mode === 'user' && !!userId, staleTime: 0, retry: false });
  const q = mode === 'profile' ? pq : uq;
  const selected = mode === 'profile' ? profileId : userId;
  const data = React.useMemo(() => {
    if (mode === 'profile') return pq.data ? { id: pq.data.profile.id, name: pq.data.profile.name, read_only: pq.data.profile.read_only, is_mine: pq.data.profile.is_mine, menus: pq.data.menus } : undefined;
    return uq.data ? { id: uq.data.user.id, name: `${uq.data.user.name} (${uq.data.user.profile})`, read_only: uq.data.user.read_only, is_mine: uq.data.user.is_mine, menus: uq.data.menus } : undefined;
  }, [mode, pq.data, uq.data]);
  const menus = React.useMemo(() => data?.menus ?? [], [data]);
  const tree = React.useMemo(() => buildTree(menus), [menus]);
  const base = React.useMemo(() => Object.fromEntries(menus.map((m) => [m.id, flagsOf(m)])) as Record<number, Flags>, [menus]);
  const readOnly = !!data?.read_only;

  React.useEffect(() => { setState(base); setOpen(new Set(tree.map((n) => n.id))); }, [base, tree]);

  const flags = (id: number): Flags => state[id] ?? base[id] ?? { view: false, add: false, edit: false, delete: false };
  const changed = menus.filter((m) => base[m.id] && !same(flags(m.id), base[m.id]));
  const givenView = menus.filter((m) => m.page && flags(m.id).view).length;

  const term = search.trim().toLowerCase();
  const matches = React.useCallback((n: Node): boolean => {
    const own = (!term || n.name.toLowerCase().includes(term)) && (!onlyGiven || (n.page && RIGHT_KEYS.some((k) => flags(n.id)[k])));
    return own || n.kids.some(matches);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, onlyGiven, state, base]);
  const rows = flatten(tree, term || onlyGiven ? new Set(menus.map((m) => m.id)) : open, matches);

  const setOne = (m: RightsMenu, k: RightKey, on: boolean) => {
    setState((s) => {
      const cur = { ...(s[m.id] ?? base[m.id]) };
      if (!canSet(m, k)) return s;
      cur[k] = on;
      if (on && k !== 'view' && canSet(m, 'view')) cur.view = true; // a page that can be changed must also be seen
      if (!on && k === 'view') for (const o of ['add', 'edit', 'delete'] as const) if (canSet(m, o)) cur[o] = false;
      return { ...s, [m.id]: cur };
    });
  };
  const setMany = (list: RightsMenu[], k: RightKey, on: boolean) => list.forEach((m) => setOne(m, k, on));
  const groupState = (list: RightsMenu[], k: RightKey): boolean | 'indeterminate' | null => {
    const act = list.filter((m) => canSet(m, k));
    if (!act.length) return null;
    const n = act.filter((m) => flags(m.id)[k]).length;
    return n === 0 ? false : n === act.length ? true : 'indeterminate';
  };
  const visiblePages = rows.filter((n) => n.page);

  const copyFrom = async (otherId: string) => {
    if (!otherId || otherId === profileId) return;
    try {
      const other = await fetchProfileRights(Number(otherId));
      const map = new Map(other.menus.map((m) => [m.id, m]));
      setState((s) => {
        const next = { ...s };
        for (const m of menus) {
          const o = map.get(m.id);
          const cur = { ...(next[m.id] ?? base[m.id]) };
          for (const k of RIGHT_KEYS) if (canSet(m, k)) cur[k] = o ? o[k] : false;
          next[m.id] = cur;
        }
        return next;
      });
      toast.success('Rights copied', `Copied from ${other.profile.name}. Review the changes, then save.`);
    } catch (err) { toast.error('Not copied', (err as Error).message); }
  };

  const save = async () => {
    if (!data || !changed.length) return;
    setSaving(true);
    try {
      const body = changed.map((m) => ({ menu_id: m.id, ...flags(m.id) }));
      const res = mode === 'profile' ? await saveProfileRights(data.id, body) : await saveUserRights(data.id, body);
      toast.success('Rights saved', res.message);
      for (const key of ['rights-profile', 'rights-profiles', 'rights-user', 'rights-users']) qc.invalidateQueries({ queryKey: ['live', key] });
    } catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };

  const followProfile = () => setState((s) => {
    const next = { ...s };
    for (const m of menus) {
      if (!m.profile) continue;
      const cur = { ...(next[m.id] ?? base[m.id]) };
      for (const k of RIGHT_KEYS) if (canSet(m, k)) cur[k] = m.profile[k];
      next[m.id] = cur;
    }
    return next;
  });
  const switchMode = (v: string) => { setMode(v as 'profile' | 'user'); setSearch(''); setOnlyGiven(false); };

  const toggleOpen = (id: number) => setOpen((o) => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div className="space-y-4">
      <Tabs value={mode} onValueChange={switchMode}>
        <TabsList><TabsTrigger value="profile">By profile</TabsTrigger><TabsTrigger value="user">By user</TabsTrigger></TabsList>
      </Tabs>
      <p className="max-w-3xl text-sm text-text-secondary">
        {mode === 'profile'
          ? 'Choose a profile and tick what its users may do on each page. A user sees a page only when View is ticked. Changes apply the next time those users sign in or reload.'
          : 'A user follows the rights of their profile. Use this tab only for an exception: tick or untick a page for one user and only the difference is stored. "Follow the profile" brings the user back in line.'}
      </p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {mode === 'profile' ? (
          <>
            <Field label="Profile" required>{(a) => <Select id={a.id} value={profileId} onValueChange={setProfileId} placeholder="Choose a profile" options={(profiles.data ?? []).map((p) => ({ value: String(p.id), label: `${p.name} (${p.users} ${p.users === 1 ? 'user' : 'users'})` }))} />}</Field>
            <Field label="Copy rights from" helper="Fills the ticks below. Nothing is saved until you press Save.">{(a) => <Select id={a.id} value="" onValueChange={copyFrom} disabled={!data || readOnly} placeholder="Choose a profile" options={(profiles.data ?? []).filter((p) => String(p.id) !== profileId).map((p) => ({ value: String(p.id), label: p.name }))} />}</Field>
          </>
        ) : (
          <>
            <Field label="Profile">{(a) => <Select id={a.id} value={userProfile || 'all'} onValueChange={(v) => { setUserProfile(v === 'all' ? '' : v); setUserId(''); }} options={[{ value: 'all', label: 'All profiles' }, ...(profiles.data ?? []).map((p) => ({ value: String(p.id), label: p.name }))]} />}</Field>
            <Field label="User" required>{(a) => <Select id={a.id} value={userId} onValueChange={setUserId} placeholder={users.isLoading ? 'Loading users' : 'Choose a user'} options={(users.data ?? []).map((u) => ({ value: String(u.id), label: `${u.name} - ${u.user_name}${userProfile ? '' : ` (${u.profile})`}${u.own_rows ? ` · ${u.own_rows} own rights` : ''}` }))} />}</Field>
          </>
        )}
        <Field label="Find a page" className="lg:col-span-2">{(a) => <SearchInput {...a} value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} placeholder="Page or menu name" />}</Field>
      </div>

      {profiles.error && <ErrorState description={(profiles.error as Error).message} onRetry={() => profiles.refetch()} />}
      {mode === 'user' && users.error && <ErrorState description={(users.error as Error).message} onRetry={() => users.refetch()} />}
      {!selected ? <Card><EmptyState title={mode === 'profile' ? 'Choose a profile' : 'Choose a user'} description="The current rights are shown as a list of menus, grouped as in the menu bar." /></Card> : q.isLoading ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : data && (
        <>
          {data.read_only && <Alert variant="warning" title="View only">Only an administrator can change the rights of the Admin {mode === 'profile' ? 'profile' : 'users'}, and only a Super Admin those of the Super Admin {mode === 'profile' ? 'profile' : 'users'}.</Alert>}
          {data.is_mine && !data.read_only && <Alert variant="info" title={mode === 'profile' ? 'This is your own profile' : 'This is your own login'}>You can change it, but you cannot remove your own access to this screen.</Alert>}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-sm text-text-secondary">
              <span className="inline-flex items-center gap-1.5 font-medium text-navy">{mode === 'profile' ? <ShieldCheck className="size-4" aria-hidden /> : <UserRound className="size-4" aria-hidden />}{data.name}</span>
              <Badge variant="neutral">{fmtInt(givenView)} pages visible</Badge>
              {changed.length > 0 && <Badge variant="warning">{fmtInt(changed.length)} {changed.length === 1 ? 'page' : 'pages'} changed</Badge>}
              <label className="flex items-center gap-2"><Checkbox checked={onlyGiven} onCheckedChange={(v) => setOnlyGiven(v === true)} />Only pages with rights</label>
            </div>
            <div className="flex gap-2">
              {mode === 'user' && <Button type="button" variant="outline" disabled={saving || readOnly} onClick={followProfile}><UserRound className="size-3.5" />Follow the profile</Button>}
              <Button type="button" variant="outline" disabled={!changed.length || saving} onClick={() => setState(base)}><RotateCcw className="size-3.5" />Undo changes</Button>
              <Button type="button" disabled={!changed.length || saving || readOnly} onClick={save}><Save className="size-3.5" />{saving ? 'Saving' : 'Save rights'}</Button>
            </div>
          </div>

          <Card className="overflow-hidden">
            {rows.length === 0 ? <EmptyState title="No page matches" description="Change the search or untick the filter." /> : (
              <div className="overflow-x-auto">
                <table className={`${TABLE} min-w-[40rem]`}>
                  <thead className={HEAD}><tr>
                    <th className={TH}>Menu page</th>
                    {RIGHT_KEYS.map((k) => {
                      const st = groupState(visiblePages, k);
                      return <th key={k} className={`${TH} w-24 text-center`}><span className="flex items-center justify-center gap-2">{st !== null && !readOnly && <Checkbox aria-label={`${LABEL[k]} on every listed page`} checked={st} onCheckedChange={(v) => setMany(visiblePages, k, v === true)} />}{LABEL[k]}</span></th>;
                    })}
                  </tr></thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((n) => {
                      const isGroup = n.kids.length > 0;
                      const scope = isGroup ? leaves(n).filter((x) => x.page) : [n];
                      return (
                        <tr key={n.id} className={isGroup ? 'bg-background/70' : 'hover:bg-background/60'}>
                          <td className={TD} style={{ paddingLeft: `${0.75 + n.depth * 1.25}rem` }}>
                            {isGroup ? (
                              <button type="button" className="inline-flex items-center gap-1.5 font-semibold text-navy" aria-expanded={open.has(n.id)} onClick={() => toggleOpen(n.id)}>
                                {open.has(n.id) || term || onlyGiven ? <ChevronDown className="size-4" aria-hidden /> : <ChevronRight className="size-4" aria-hidden />}{n.name}
                                <span className="text-support font-normal text-text-secondary">{scope.length} pages</span>
                              </button>
                            ) : (
                              <>
                                <span className="text-foreground">{n.name}</span>
                                {mode === 'user' && n.profile && !same(flags(n.id), n.profile) && <Badge variant="info" className="ml-2"><Pencil className="size-3" aria-hidden />Differs from profile</Badge>}
                              </>
                            )}
                          </td>
                          {RIGHT_KEYS.map((k) => {
                            if (isGroup && !n.page) {
                              const st = groupState(scope, k);
                              return <td key={k} className={`${TD} text-center`}>{st !== null && !readOnly ? <Checkbox aria-label={`${LABEL[k]} on every page of ${n.name}`} checked={st} onCheckedChange={(v) => setMany(scope, k, v === true)} /> : null}</td>;
                            }
                            const ok = canSet(n, k) && !readOnly;
                            return <td key={k} className={`${TD} text-center`}><Checkbox aria-label={`${LABEL[k]} on ${n.name}`} title={!ok && !readOnly ? 'You do not hold this right yourself, so you cannot give it' : undefined} disabled={!ok} checked={flags(n.id)[k]} onCheckedChange={(v) => setOne(n, k, v === true)} /></td>;
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          <p className="flex items-center gap-1.5 text-support text-text-secondary"><Info className="size-3.5" aria-hidden />Ticking Add, Edit or Delete also ticks View. Unticking View clears the other three.</p>
        </>
      )}
    </div>
  );
}
