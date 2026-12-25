'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox, Switch } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { FormDialog } from '@/features/exam/common';
import { day } from '@/features/finance/deposit/common';
import { OpenFile, today } from '@/features/office/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { deleteGallery, fetchGallery, saveGallery, setGalleryActive, type GalleryRow } from '@/services/comm-content';
import { toast } from '@/stores/toast-store';
import { ClassTargets, EMPTY_TARGETS, FILE_INPUT, ListCard, ListFilters, MB, readUpload, saveError, targetBody, TD, TH, useListState } from './common';

/** Photos and videos of the student app (legacy: photo_video_gallary). */
export function GalleryScreen() {
  const list = useListState();
  const qc = useQueryClient();
  const [type, setType] = React.useState('all');
  const [adding, setAdding] = React.useState(false);
  const [removing, setRemoving] = React.useState<GalleryRow | null>(null);
  const [busy, setBusy] = React.useState<number | null>(null);
  const params = { ...list.params, type: type === 'all' ? undefined : type };
  const q = useQuery({ queryKey: ['live', 'comm-gallery', list.institute_id, list.syear, list.term_id, params], queryFn: () => fetchGallery(params), enabled: list.ready, staleTime: 0, retry: false });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'comm-gallery'] });
  const toggle = async (r: GalleryRow, on: boolean) => {
    setBusy(r.id);
    try { toast.success('Saved', (await setGalleryActive(r.id, on)).message); await refresh(); } catch (err) { toast.error('Not saved', (err as Error).message); } finally { setBusy(null); }
  };
  return (
    <div className="space-y-4">
      <ListFilters scope={list.scope} onScope={list.setScope} search={list.search} onSearch={list.setSearch} placeholder="Search title or album"
        action={<Button onClick={() => setAdding(true)}><Plus className="size-3.5" />Add photos or video</Button>}>
        <Field label="Type" className="w-32">{(a) => <Select {...a} value={type} onValueChange={(v) => { setType(v); list.setPage(1); }} options={[{ value: 'all', label: 'All' }, { value: 'Photo', label: 'Photos' }, { value: 'Video', label: 'Videos' }]} />}</Field>
      </ListFilters>
      <ListCard query={q} list={list} rows={q.data?.data} meta={q.data?.meta} filtered={list.filtered || type !== 'all'}
        empty={{ title: 'The gallery is empty', description: 'Add photos or a YouTube video for a class.' }}
        head={<><th className={TH}>Date</th><th className={TH}>Album and title</th><th className={TH}>Type</th><th className={TH}>Semester</th><th className={TH}>Division</th><th className={TH}>Show</th><th className={TH}>In the app</th><th className={`${TH} w-16 text-right`}>Actions</th></>}
        row={(r) => (
          <tr key={r.id} className="hover:bg-background/60">
            <td className={`${TD} whitespace-nowrap`}>{day(r.date)}</td>
            <td className={TD}><span className="font-medium">{r.title}</span><span className="block text-support text-text-secondary">{r.album || 'No album'}</span></td>
            <td className={TD}>{r.type}</td>
            <td className={TD}>{r.standard}</td>
            <td className={TD}>{r.division ?? '-'}</td>
            <td className={TD}>
              {r.link ? <a href={r.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">Watch<ExternalLink className="size-3.5" aria-hidden /></a>
                : r.type === 'Photo' && r.has_file ? <OpenFile path={`comm/gallery/${r.id}/file`} label="View" /> : '-'}
            </td>
            <td className={TD}><span className="flex items-center gap-2"><Switch checked={r.active} disabled={busy === r.id} onCheckedChange={(x) => toggle(r, x)} aria-label={`Show ${r.title} in the app`} />{r.active ? 'Active' : 'Inactive'}</span></td>
            <td className={`${TD} text-right`}><Button size="sm" variant="ghost" aria-label={`Delete ${r.title}`} onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button></td>
          </tr>
        )} />
      {adding && <AddDialog onClose={() => setAdding(false)} onSaved={() => { setAdding(false); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="gallery item" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Deleted', (await deleteGallery(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function AddDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState({ date: today(), title: '', album: '', type: 'Photo', link: '' });
  const [targets, setTargets] = React.useState(EMPTY_TARGETS);
  const [files, setFiles] = React.useState<File[]>([]);
  const [notify, setNotify] = React.useState(true);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const set = (k: keyof typeof v, x: string) => setV((s) => ({ ...s, [k]: x }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!v.title.trim()) bad.title = 'Title is required.';
    if (!v.album.trim()) bad.album_title = 'Album title is required.';
    if (v.type === 'Photo' && (files.length < 1 || files.length > 10)) bad.files = 'Choose 1 to 10 photos.';
    if (v.type === 'Photo' && files.some((f) => f.size > 4 * MB)) bad.files = 'Each photo must be 4 MB or smaller.';
    // the server takes at most 40 MB in one request, and files grow by a third on the way
    else if (v.type === 'Photo' && files.reduce((sum, f) => sum + f.size, 0) > 24 * MB) bad.files = 'Together the photos must be 24 MB or smaller. Add the rest in a second go.';
    if (v.type === 'Video' && !v.link.trim()) bad.youtube_link = 'Enter the YouTube link.';
    const cls = targetBody(targets, bad);
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      const body = { date: v.date, title: v.title.trim(), album_title: v.album.trim(), type: v.type, ...cls, notify, ...(v.type === 'Photo' ? { files: await Promise.all(files.map(readUpload)) } : { youtube_link: v.link.trim() }) };
      toast.success('Saved', (await saveGallery(body)).message);
      onSaved();
    } catch (err) { saveError(err, setErrors); } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="lg" title="Add photos or video" onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date" required error={errors.date}>{(a) => <DatePicker id={a.id} value={v.date} onValueChange={(x) => set('date', x)} />}</Field>
        <Field label="Type" required error={errors.type}>{(a) => <Select {...a} value={v.type} onValueChange={(x) => set('type', x)} options={[{ value: 'Photo', label: 'Photo' }, { value: 'Video', label: 'Video (YouTube)' }]} />}</Field>
        <Field label="Title" required error={errors.title}>{(a) => <Input {...a} maxLength={250} value={v.title} onChange={(e) => set('title', e.target.value)} />}</Field>
        <Field label="Album title" required error={errors.album_title}>{(a) => <Input {...a} maxLength={150} value={v.album} onChange={(e) => set('album', e.target.value)} />}</Field>
      </div>
      {v.type === 'Photo'
        ? <Field label="Photos" required error={errors.files} helper="JPG or PNG, up to 10 photos of 4 MB each, 24 MB together.">{(a) => <input {...a} type="file" multiple accept="image/jpeg,image/png" className={FILE_INPUT} onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />}</Field>
        : <Field label="YouTube link" required error={errors.youtube_link}>{(a) => <Input {...a} type="url" placeholder="https://youtu.be/..." value={v.link} onChange={(e) => set('link', e.target.value)} />}</Field>}
      <ClassTargets value={targets} onChange={setTargets} errors={errors} />
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={notify} onCheckedChange={(x) => setNotify(x === true)} />List it under the students&apos; app notifications (no phone alert)</label>
    </FormDialog>
  );
}
