'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LayoutTemplate, Pencil, Printer, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { FormDialog, run } from '@/features/exam/common';
import { Header } from '@/features/inventory/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import {
  deletePaperTemplate, fetchPaperTemplates, fetchPrintPaper, savePaperTemplate,
  type PaperLayout, type PaperTemplate, type PrintPaper, type PrintQuestion,
} from '@/services/lms-paper-templates';
import { YES_NO } from './common';

/** Question Paper > Templates, and printing a paper with one of them. */

const KEYS = ['lms-paper-templates'];
const PLACEHOLDERS = '{{institute_name}}, {{paper_name}}, {{semester}}, {{subject}}, {{total_marks}}, {{time}}';

/** Removes anything that could run before a question/option's stored HTML is rendered inline in the paper. */
function safeHtml(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,iframe,object,embed,form,input,button,link,meta,base,svg,math,style').forEach((n) => n.remove());
  doc.body.querySelectorAll('*').forEach((el) => Array.from(el.attributes).forEach((a) => {
    const value = a.value.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
    if (a.name.startsWith('on') || /^(javascript|vbscript|data:text)/.test(value)) el.removeAttribute(a.name);
  }));
  return doc.body.innerHTML;
}

/** The sheet carries its own styles so the preview and the printed page look the same. */
const SHEET_CSS = `
.qp{color:#111;background:#fff;line-height:1.45}
.qp h1{font-size:1.35em;margin:0;font-weight:700}
.qp h2{font-size:1.1em;margin:.2em 0 0;font-weight:600}
.qp .qp-meta{display:flex;justify-content:space-between;gap:1em;border-bottom:1px solid #111;padding:.4em 0;margin-bottom:.6em;font-weight:600}
.qp .qp-fields{display:flex;flex-wrap:wrap;gap:.5em 2em;margin:.6em 0}
.qp .qp-fields span{flex:1;min-width:12em;border-bottom:1px dotted #111}
.qp ul{list-style:disc;padding-left:1.4em;margin:.3em 0}
.qp ol{list-style:decimal;padding-left:1.4em;margin:.3em 0}
.qp .qp-section{display:flex;justify-content:space-between;font-weight:700;margin:1em 0 .4em;break-after:avoid}
.qp .qp-q{display:flex;gap:.6em;margin:.6em 0;break-inside:avoid}
.qp .qp-body{flex:1;min-width:0;overflow-wrap:anywhere}
.qp .qp-marks{white-space:nowrap}
.qp .qp-options{display:grid;grid-template-columns:1fr 1fr;gap:.2em 1.5em;margin-top:.3em}
.qp img{max-width:100%;max-height:18em;margin-top:.4em}
.qp table{border-collapse:collapse}.qp td,.qp th{border:1px solid #111;padding:.2em .5em}
.qp .qp-line{border-bottom:1px solid #999;height:1.8em}
.qp .qp-footer{text-align:center;margin-top:1.5em}
`;

/**
 * The page margins are part of the printed document: "Margins: None" in the print dialog overrides @page. The table's
 * head and foot repeat on every page, which keeps the top and bottom space on the second page and after.
 */
const PRINT_CSS = `
@page{size:A4;margin:0}
body{margin:0}
.qp-page{width:100%;border-collapse:collapse}
.qp-page>*>tr>td{padding:0 15mm}
.qp-gap{height:14mm}
`;
const GAP = '<tr><td><div class="qp-gap"></div></td></tr>';

function printSheet(node: HTMLElement | null, title: string) {
  if (!node) return;
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(`<!doctype html><meta charset="utf-8"><title></title><style>${PRINT_CSS}${SHEET_CSS}</style><table class="qp-page"><thead>${GAP}</thead><tbody><tr><td>${node.outerHTML}</td></tr></tbody><tfoot>${GAP}</tfoot></table>`);
  doc.close();
  doc.title = title;
  const print = () => {
    frame.contentWindow!.focus();
    frame.contentWindow!.print();
    setTimeout(() => frame.remove(), 60_000);
  };
  // Figures have to arrive before the page is laid out.
  const pending = Array.from(doc.images).filter((i) => !i.complete);
  Promise.all(pending.map((i) => new Promise((done) => { i.onload = i.onerror = done; }))).then(print);
}

const fill = (text: string, p: PrintPaper) => {
  const values: Record<string, string> = {
    institute_name: p.institute_name, paper_name: p.paper_name, semester: p.semester, subject: p.subject,
    total_marks: String(p.total_marks), time: p.time_allowed ? `${p.time_allowed} minutes` : '—',
  };
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, key) => values[key] ?? m);
};

/** A line that only states the time limit is left out of an untimed paper. */
const meta = (text: string, p: PrintPaper) => (!p.time_allowed && /^[^{}]*\{\{\s*time\s*\}\}[^{}]*$/.test(text) ? '' : fill(text, p));

function Sheet({ paper, layout, innerRef }: { paper: PrintPaper; layout: PaperLayout; innerRef: React.Ref<HTMLDivElement> }) {
  const groups: { name: string; items: PrintQuestion[] }[] = [];
  if (layout.group_by_type) {
    paper.questions.forEach((q) => {
      const found = groups.find((g) => g.name === q.type);
      if (found) found.items.push(q); else groups.push({ name: q.type, items: [q] });
    });
  } else groups.push({ name: '', items: paper.questions });
  let n = 0;
  return (
    <div ref={innerRef} className="qp" style={{ fontSize: `${layout.font_size}pt`, fontFamily: layout.font === 'serif' ? 'Georgia, "Times New Roman", serif' : 'Arial, sans-serif' }}>
      <div style={{ textAlign: layout.align }}>
        {layout.title && <h1>{fill(layout.title, paper)}</h1>}
        {layout.subtitle && <h2>{fill(layout.subtitle, paper)}</h2>}
        {layout.context && <div>{fill(layout.context, paper)}</div>}
      </div>
      <div className="qp-meta"><div>{meta(layout.meta_left, paper)}</div><div>{meta(layout.meta_right, paper)}</div></div>
      {layout.student_fields.length > 0 && <div className="qp-fields">{layout.student_fields.map((f) => <span key={f}>{f}:</span>)}</div>}
      {layout.instructions.length > 0 && <div><strong>Instructions</strong><ol>{layout.instructions.map((i, k) => <li key={k}>{fill(i, paper)}</li>)}</ol></div>}
      {groups.map((g, gi) => (
        <div key={g.name || gi}>
          {g.name && <div className="qp-section"><span>Section {String.fromCharCode(65 + (gi % 26))}: {g.name}</span>{layout.show_marks && <span>[{g.items.reduce((t, q) => t + q.points, 0)}]</span>}</div>}
          {g.items.map((q) => {
            n += 1;
            return (
              <div key={q.id} className="qp-q">
                <strong>Q.{n}</strong>
                <div className="qp-body">
                  <div dangerouslySetInnerHTML={{ __html: safeHtml(q.html) }} />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {q.figures.map((src, k) => <img key={k} src={src} alt={`Figure for question ${n}`} />)}
                  {q.options.length > 0 && <div className="qp-options">{q.options.map((o, k) => <div key={k} style={{ display: 'flex', gap: '.4em' }}><span>({String.fromCharCode(97 + (k % 26))})</span><span dangerouslySetInnerHTML={{ __html: safeHtml(o) }} /></div>)}</div>}
                  {q.options.length === 0 && Array.from({ length: layout.answer_lines }, (_, k) => <div key={k} className="qp-line" />)}
                </div>
                {layout.show_marks && <span className="qp-marks">[{q.points}]</span>}
              </div>
            );
          })}
        </div>
      ))}
      {layout.footer && <div className="qp-footer">{fill(layout.footer, paper)}</div>}
    </div>
  );
}

export function PrintPaperDialog({ paperId, onClose }: { paperId: number | null; onClose: () => void }) {
  const { ready } = useLive();
  const paper = useQuery({ queryKey: ['live', 'lms-print-paper', paperId], queryFn: () => fetchPrintPaper(paperId!), enabled: ready && !!paperId });
  const templates = useQuery({ queryKey: ['live', 'lms-paper-templates'], queryFn: fetchPaperTemplates, enabled: ready && !!paperId });
  const [chosen, setChosen] = React.useState('0');
  const sheet = React.useRef<HTMLDivElement>(null);
  const layout = templates.data?.data.find((t) => String(t.id) === chosen)?.settings ?? templates.data?.meta.defaults;
  const error = (paper.error ?? templates.error) as Error | null;
  return (
    <Dialog open={!!paperId} onOpenChange={(o) => { if (!o) onClose(); }}>
      {paperId && (
        <DialogContent size="lg" title="Print question paper" description={paper.data?.paper_name}
          footer={<><Button variant="outline" onClick={onClose}>Close</Button><Button disabled={!paper.data?.questions.length || !layout} onClick={() => printSheet(sheet.current, paper.data!.paper_name)}><Printer aria-hidden />Print</Button></>}>
          <div className="space-y-4">
            <Field label="Template">{(a) => <Select {...a} value={chosen} onValueChange={setChosen} options={[{ value: '0', label: 'Standard layout' }, ...(templates.data?.data ?? []).map((t) => ({ value: String(t.id), label: t.name }))]} />}</Field>
            {error ? <ErrorState description={error.message} />
              : !paper.data || !layout ? <Skeleton className="h-60" />
                : paper.data.questions.length === 0 ? <p className="text-sm text-subtle">This paper has no questions.</p>
                  : <div className="theme-paper rounded-control border border-border bg-white p-4"><style>{SHEET_CSS}</style><Sheet innerRef={sheet} paper={paper.data} layout={layout} /></div>}
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}

type Form = { id: number | null; name: string; settings: PaperLayout };
const TEXTS = [
  ['title', 'Heading'], ['subtitle', 'Second line'], ['context', 'Third line'], ['meta_left', 'Left of the rule'], ['meta_right', 'Right of the rule'], ['footer', 'Footer'],
] as const;

export function PaperTemplates() {
  const { ready } = useLive();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['live', 'lms-paper-templates'], queryFn: fetchPaperTemplates, enabled: ready });
  const [form, setForm] = React.useState<Form | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<PaperTemplate | null>(null);
  const set = (patch: Partial<PaperLayout>) => setForm((f) => f && ({ ...f, settings: { ...f.settings, ...patch } }));
  const rows = q.data?.data ?? [];

  return (
    <div className="space-y-4">
      <Header note="How a question paper is laid out when printed. To print, use the printer button on a paper." label="Add template" onAdd={() => q.data && setForm({ id: null, name: '', settings: q.data.meta.defaults })} disabled={!q.data} />
      {!ready || q.isLoading ? <Skeleton className="h-24" />
        : q.error ? <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card>
          : rows.length === 0 ? <Card><EmptyState icon={<LayoutTemplate aria-hidden />} title="No templates of your own" description="Papers print with the standard layout until you add one." /></Card>
            : (
              <Card className="divide-y divide-border">
                {rows.map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0"><p className="truncate font-medium">{t.name}</p><p className="truncate text-support text-subtle">{[t.settings.title, t.settings.subtitle].filter(Boolean).join(' · ')}</p></div>
                    <div className="flex gap-1">
                      <Button size="sm" variant="outline" aria-label={`Edit ${t.name}`} onClick={() => setForm({ id: t.id, name: t.name, settings: t.settings })}><Pencil aria-hidden className="h-4 w-4" /></Button>
                      <Button size="sm" variant="outline" aria-label={`Delete ${t.name}`} onClick={() => setRemoving(t)}><Trash2 aria-hidden className="h-4 w-4" /></Button>
                    </div>
                  </div>
                ))}
              </Card>
            )}

      <FormDialog
        open={!!form} title={form?.id ? 'Edit template' : 'Add template'} size="lg" onClose={() => setForm(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!form) return;
          setSaving(true);
          const ok = await run(() => savePaperTemplate(form.id, { name: form.name, settings: form.settings }), qc, KEYS, 'Saved');
          setSaving(false);
          if (ok) setForm(null);
        }}
      >
        {form && (
          <>
            <Field label="Template name" required>{(a) => <Input {...a} required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</Field>
            <p className="text-support text-subtle">You can use {PLACEHOLDERS} in any line below.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {TEXTS.map(([key, label]) => <Field key={key} label={label}>{(a) => <Input {...a} maxLength={300} value={form.settings[key]} onChange={(e) => set({ [key]: e.target.value })} />}</Field>)}
              <Field label="Heading position">{(a) => <Select {...a} value={form.settings.align} onValueChange={(v) => set({ align: v as PaperLayout['align'] })} options={[{ value: 'center', label: 'Centre' }, { value: 'left', label: 'Left' }]} />}</Field>
              <Field label="Font">{(a) => <Select {...a} value={form.settings.font} onValueChange={(v) => set({ font: v as PaperLayout['font'] })} options={[{ value: 'serif', label: 'Serif' }, { value: 'sans', label: 'Sans serif' }]} />}</Field>
              <Field label="Font size (pt)">{(a) => <Input {...a} type="number" min={9} max={16} value={form.settings.font_size} onChange={(e) => set({ font_size: Number(e.target.value) })} />}</Field>
              <Field label="Answer lines under written questions">{(a) => <Input {...a} type="number" min={0} max={20} value={form.settings.answer_lines} onChange={(e) => set({ answer_lines: Number(e.target.value) })} />}</Field>
              <Field label="A section for each question type">{(a) => <Select {...a} value={form.settings.group_by_type ? '1' : '0'} onValueChange={(v) => set({ group_by_type: v === '1' })} options={YES_NO} />}</Field>
              <Field label="Show marks">{(a) => <Select {...a} value={form.settings.show_marks ? '1' : '0'} onValueChange={(v) => set({ show_marks: v === '1' })} options={YES_NO} />}</Field>
              <Field label="Blanks for the student" helper="One per line.">{(a) => <Textarea {...a} rows={3} value={form.settings.student_fields.join('\n')} onChange={(e) => set({ student_fields: e.target.value.split('\n') })} />}</Field>
              <Field label="Instructions" helper="One per line.">{(a) => <Textarea {...a} rows={3} value={form.settings.instructions.join('\n')} onChange={(e) => set({ instructions: e.target.value.split('\n') })} />}</Field>
            </div>
          </>
        )}
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="template" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deletePaperTemplate(removing.id), qc, KEYS, 'Deleted'); }} />
    </div>
  );
}
