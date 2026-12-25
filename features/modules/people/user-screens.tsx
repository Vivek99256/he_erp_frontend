'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, UserX } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { SearchInput } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { useDebounced } from '@/features/office/common';
import { useLive } from '@/hooks/use-live';
import { deactivateUser, fetchUserLookups, fetchUsers, type UserRow } from '@/services/people-users';
import { toast } from '@/stores/toast-store';
import { PAGE_SIZES } from './common';
import { UserForm } from './user-form';

const ALL = 'all';

/** Users Profile: the staff accounts. The server decides who may open, change or deactivate each one. */
export function UsersScreen() {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const [search, setSearch] = React.useState('');
  const term = useDebounced(search.trim());
  const [profile, setProfile] = React.useState(ALL);
  const [status, setStatus] = React.useState('1');
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const [open, setOpen] = React.useState<number | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<UserRow | null>(null);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { setPage(1); }, [term, profile, status, institute_id]);
  React.useEffect(() => { setOpen(null); setProfile(ALL); }, [institute_id]);
  const lookups = useQuery({ queryKey: ['live', 'people-user-lookups', institute_id], queryFn: fetchUserLookups, enabled: ready, retry: false });
  const q = useQuery({
    queryKey: ['live', 'people-users', institute_id, term, profile, status, page, size],
    queryFn: () => fetchUsers({ q: term || undefined, profile_id: profile === ALL ? undefined : profile, status: status === ALL ? undefined : status, page, per_page: size }),
    enabled: ready, staleTime: 0, retry: false,
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['live', 'people-users'] });
    qc.invalidateQueries({ queryKey: ['live', 'people-user-lookups'] });
  };

  if (open !== null) {
    if (lookups.error) return <ErrorState description={(lookups.error as Error).message} onRetry={() => lookups.refetch()} />;
    if (!lookups.data) return <Card><Loading /></Card>;
    return <UserForm key={String(open)} id={open === 'new' ? null : open} lookups={lookups.data} onBack={() => setOpen(null)} onCreated={(id) => { refresh(); setOpen(id); }} onSaved={refresh} />;
  }

  const manager = q.data?.meta.manager;
  const filtered = !!term || profile !== ALL || status !== '1';
  const confirm = async () => {
    if (!removing) return;
    setBusy(true);
    try { toast.success('User deactivated', (await deactivateUser(removing.id)).message); refresh(); } catch (err) { toast.error('Not deactivated', (err as Error).message); } finally { setBusy(false); setRemoving(null); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-72 max-w-full"><SearchInput aria-label="Search users" placeholder="Search name, user name, mobile or ID" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
          <div className="w-48"><Select aria-label="User profile" value={profile} onValueChange={setProfile} options={[{ value: ALL, label: 'All profiles' }, ...(lookups.data?.filter_profiles ?? []).map((p) => ({ value: String(p.id), label: p.name }))]} /></div>
          <div className="w-40"><Select aria-label="Status" value={status} onValueChange={setStatus} options={[{ value: '1', label: 'Active' }, { value: '0', label: 'Inactive' }, { value: ALL, label: 'All' }]} /></div>
        </div>
        {manager && <Button onClick={() => setOpen('new')} disabled={institute_id === 'all'}><Plus className="size-3.5" />Add user</Button>}
      </div>
      {q.data && !manager && <p className="text-sm text-text-secondary">You can see and update your own record. Other users are managed by the office.</p>}
      <Card className="overflow-hidden">
        {q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data ? <Loading /> : q.data.data.length === 0 ? (
          <EmptyState title={filtered ? 'Nothing matches' : 'No users'} description={filtered ? 'Try a different search or filter.' : 'No staff accounts yet.'} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className={`${TABLE} min-w-[52rem]`}>
                <thead className={HEAD}><tr><th className={TH}>Name</th><th className={TH}>Profile</th><th className={TH}>Mobile</th><th className={TH}>Email</th><th className={TH}>Status</th><th className={`${TH} w-28 text-right`}>Actions</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {q.data.data.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className={TD}><span className="font-medium">{r.name || r.user_name}</span><span className="block text-support text-text-secondary">{r.user_name}{r.employee_no ? ` · ID ${r.employee_no}` : ''}</span></td>
                      <td className={TD}>{r.profile ?? '-'}</td>
                      <td className={TD}>{r.mobile || '-'}</td>
                      <td className={`${TD} max-w-[16rem] truncate`}>{r.email || '-'}</td>
                      <td className={TD}><Badge variant={r.active ? 'success' : 'neutral'}>{r.active ? 'Active' : 'Inactive'}</Badge></td>
                      <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                        {r.can_open && <Button size="sm" variant="ghost" aria-label={`Open ${r.name}`} onClick={() => setOpen(r.id)}><Pencil className="size-3.5" /></Button>}
                        {r.can_deactivate && <Button size="sm" variant="ghost" aria-label={`Deactivate ${r.name}`} onClick={() => setRemoving(r)}><UserX className="size-3.5 text-danger-fg" /></Button>}
                      </span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page - 1} pageCount={q.data.meta.last_page} pageSize={size} total={q.data.meta.total} onPageChange={(p) => setPage(p + 1)} onPageSizeChange={(n) => { setSize(n); setPage(1); }} sizes={PAGE_SIZES} />
          </>
        )}
      </Card>
      <Dialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <DialogContent size="sm" title="Deactivate this user?" footer={<><Button variant="outline" onClick={() => setRemoving(null)}>Cancel</Button><Button variant="destructive" loading={busy} onClick={confirm}>Deactivate</Button></>}>
          <p className="text-sm text-text-secondary">{removing?.name} will no longer be able to sign in. Their records stay, and the account can be made active again by opening it.</p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
