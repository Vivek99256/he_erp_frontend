'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bold, Heading3, Italic, List, ListOrdered, Pencil, Plus, Trash2, Underline } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/states';
import { FormDialog } from '@/features/exam/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { deleteAbout, fetchAbout, saveAbout, type AboutEntry } from '@/services/comm-content';
import { toast } from '@/stores/toast-store';
import { Loading, saveError } from './common';

const paper = (html: string) => `<!doctype html><meta charset="utf-8"><style>body{margin:12px;background:#fff;color:#111;font:14px/1.55 system-ui,sans-serif;overflow-wrap:anywhere}img,table{max-width:100%}h1,h2,h3{margin:.4em 0}</style>${html}`;

/** The stored description on white paper. The frame is sandboxed, so nothing in it can run. */
const Preview = ({ title, html }: { title: string; html: string }) => <iframe title={title} sandbox="" srcDoc={paper(html)} className="theme-paper h-48 w-full rounded-control border border-border bg-white" />;

/** Removes anything that could run before stored text is put into the editor. The server cleans it again on save. */
function safeHtml(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,iframe,object,embed,form,input,button,link,meta,base,svg,math,style').forEach((n) => n.remove());
  doc.body.querySelectorAll('*').forEach((el) => Array.from(el.attributes).forEach((a) => {
    const value = a.value.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
    if (a.name.startsWith('on') || /^(javascript|vbscript|data:text)/.test(value)) el.removeAttribute(a.name);
  }));
  return doc.body.innerHTML;
}

const TOOLS = [
  { label: 'Bold', cmd: 'bold', Icon: Bold }, { label: 'Italic', cmd: 'italic', Icon: Italic }, { label: 'Underline', cmd: 'underline', Icon: Underline },
  { label: 'Heading', cmd: 'formatBlock', arg: 'H3', Icon: Heading3 }, { label: 'Bulleted list', cmd: 'insertUnorderedList', Icon: List }, { label: 'Numbered list', cmd: 'insertOrderedList', Icon: ListOrdered },
];

/** About Us and the other institute details of the student app (legacy: schooldetail). */
export function AboutUsScreen() {
  const { ready, institute_id } = useLive();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['live', 'comm-about', institute_id], queryFn: fetchAbout, enabled: ready, staleTime: 0, retry: false });
  const [editing, setEditing] = React.useState<{ type: string; entry: AboutEntry | null } | null>(null);
  const [removing, setRemoving] = React.useState<AboutEntry | null>(null);
  if (q.error) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!ready || !q.data) return <Loading />;
  const { data: entries, meta } = q.data;
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'comm-about'] });
  // Types filled by the old screen under another name are still listed, so nothing is hidden
  const types = [...meta.types, ...entries.map((e) => e.type).filter((t) => !meta.types.includes(t))];
  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">What parents and students read about the institute in the app. One entry for each type.</p>
      <div className="grid gap-4 lg:grid-cols-2">
        {types.map((type) => {
          const entry = entries.find((e) => e.type === type) ?? null;
          return (
            <Card key={type} className="space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-navy">{type}</h2>
                <span className="flex gap-1">
                  {entry ? (
                    <>
                      <Button size="sm" variant="outline" aria-label={`Edit ${type}`} onClick={() => setEditing({ type, entry })}><Pencil className="size-3.5" />Edit</Button>
                      <Button size="sm" variant="ghost" aria-label={`Delete ${type}`} onClick={() => setRemoving(entry)}><Trash2 className="size-3.5" /></Button>
                    </>
                  ) : <Button size="sm" onClick={() => setEditing({ type, entry: null })}><Plus className="size-3.5" />Add</Button>}
                </span>
              </div>
              {entry ? <Preview title={type} html={entry.content} /> : <p className="rounded-control border border-dashed border-border p-4 text-sm text-text-secondary">Not filled yet.</p>}
            </Card>
          );
        })}
      </div>
      {editing && <EditDialog type={editing.type} entry={editing.entry} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="entry" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Deleted', (await deleteAbout(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function EditDialog({ type, entry, onClose, onSaved }: { type: string; entry: AboutEntry | null; onClose: () => void; onSaved: () => void }) {
  const box = React.useRef<HTMLDivElement>(null);
  const initial = React.useMemo(() => safeHtml(entry?.content ?? ''), [entry]);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  // The dialog mounts its content after opening, so the text is put in when the box appears
  const attach = React.useCallback((el: HTMLDivElement | null) => { box.current = el; if (el) el.innerHTML = initial; }, [initial]);
  const run = (cmd: string, arg?: string) => { box.current?.focus(); document.execCommand(cmd, false, arg); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const el = box.current;
    if (!el) return;
    if (!el.textContent?.trim() && !el.querySelector('img,table')) { setErrors({ content: 'Write the description.' }); return; }
    setErrors({});
    setSaving(true);
    try { toast.success('Saved', (await saveAbout(entry?.id ?? null, { type, content: el.innerHTML })).message); onSaved(); } catch (err) { saveError(err, setErrors); } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="lg" title={entry ? `Edit ${type}` : `Add ${type}`} onClose={onClose} onSubmit={submit} saving={saving}>
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap gap-1">
        {TOOLS.map((t) => <Button key={t.label} type="button" size="icon-sm" variant="outline" aria-label={t.label} title={t.label} onMouseDown={(e) => e.preventDefault()} onClick={() => run(t.cmd, t.arg)}><t.Icon /></Button>)}
      </div>
      <div ref={attach} contentEditable suppressContentEditableWarning role="textbox" aria-multiline aria-label="Description"
        onPaste={(e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); }}
        className="theme-paper max-h-[50vh] min-h-[14rem] overflow-y-auto rounded-control border border-border bg-white p-3 text-sm text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&_h3]:text-base [&_h3]:font-semibold [&_img]:max-w-full [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5" />
      {errors.content && <p role="alert" className="text-support text-danger-fg">{errors.content}</p>}
      {errors.type && <p role="alert" className="text-support text-danger-fg">{errors.type}</p>}
    </FormDialog>
  );
}
