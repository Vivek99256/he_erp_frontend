'use client';
import * as React from 'react';
import { Plus } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { CustomProps } from '@/features/engine/types';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast-store';
import { Page } from './shared';

interface Tpl { id: string; name: string; module: string; status: string; version: string; system: string; user: string; temp: string; max: string }
const TEMPLATES: Tpl[] = [
  { id: 't1', name: 'Fee statement explainer', module: 'Finance', status: 'Published', version: 'v3', system: 'You are a helpful accounts assistant for {{institute}}. Explain fees in plain language. Never reveal other students.', user: 'Explain the fee statement for {{student_name}} ({{enrollment_no}}) for {{academic_year}}.', temp: '0.2', max: '600' },
  { id: 't2', name: 'Result remark writer', module: 'Examinations', status: 'Draft', version: 'v1', system: 'You write short, encouraging remarks for report cards. Keep each under 25 words.', user: 'Write a remark for {{student_name}} with {{percentage}} percent and attendance {{attendance}} percent.', temp: '0.6', max: '120' },
  { id: 't3', name: 'Admission enquiry reply', module: 'Admissions', status: 'Published', version: 'v2', system: 'You answer applicant questions using only the prospectus provided.', user: 'Applicant asks: {{question}}', temp: '0.3', max: '400' },
  { id: 't4', name: 'Parent message summary', module: 'Front desk', status: 'Draft', version: 'v1', system: 'Summarise parent messages in two lines and tag the topic.', user: '{{message}}', temp: '0.2', max: '150' },
];
const MODULES = ['Finance', 'Examinations', 'Admissions', 'Front desk', 'Library', 'Attendance'];
const vars = (t: string) => Array.from(new Set(Array.from(t.matchAll(/\{\{(\w+)\}\}/g)).map((m) => m[1])));

export function AiTemplatesScreen({ label }: CustomProps) {
  const [list, setList] = React.useState(TEMPLATES);
  const [sel, setSel] = React.useState(TEMPLATES[0].id);
  const t = list.find((x) => x.id === sel)!;
  const set = (patch: Partial<Tpl>) => setList((l) => l.map((x) => (x.id === sel ? { ...x, ...patch } : x)));
  const add = () => { const id = `t${list.length + 1}`; setList((l) => [...l, { id, name: 'New template', module: 'Finance', status: 'Draft', version: 'v1', system: '', user: '', temp: '0.3', max: '400' }]); setSel(id); };
  const found = vars(`${t.system} ${t.user}`);
  return (
    <Page title={label} description="Reusable prompts with {{variables}} that modules fill in at run time."
      actions={<Button onClick={add}><Plus />New template</Button>}>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[18rem_1fr]">
        <Card className="p-2">
          <ul aria-label="Templates">{list.map((x) => (
            <li key={x.id}><button type="button" aria-current={x.id === sel} onClick={() => setSel(x.id)} className={cn('w-full rounded-control px-3 py-2.5 text-left transition-colors', x.id === sel ? 'bg-primary-soft' : 'hover:bg-background')}>
              <span className="flex items-center justify-between gap-2"><span className={cn('text-sm font-medium', x.id === sel ? 'text-primary' : 'text-navy')}>{x.name}</span><StatusBadge status={x.status} /></span>
              <span className="text-support text-text-secondary">{x.module} - {x.version}</span>
            </button></li>))}</ul>
        </Card>
        <Card className="p-6">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Template name" required>{(a) => <Input {...a} value={t.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
            <Field label="Module">{(a) => <Select {...a} value={t.module} onValueChange={(v) => set({ module: v })} options={MODULES.map((m) => ({ value: m, label: m }))} />}</Field>
            <div className="md:col-span-2"><Field label="System prompt" helper="Sets the role and the rules the model must follow.">{(a) => <Textarea {...a} rows={4} value={t.system} onChange={(e) => set({ system: e.target.value })} />}</Field></div>
            <div className="md:col-span-2"><Field label="User prompt" helper="Wrap placeholders in double braces, for example {{student_name}}.">{(a) => <Textarea {...a} rows={3} value={t.user} onChange={(e) => set({ user: e.target.value })} />}</Field></div>
            <Field label="Temperature" helper="Lower is more predictable.">{(a) => <Input {...a} type="number" min={0} max={1} step={0.1} value={t.temp} onChange={(e) => set({ temp: e.target.value })} />}</Field>
            <Field label="Maximum reply tokens">{(a) => <Input {...a} type="number" min={50} value={t.max} onChange={(e) => set({ max: e.target.value })} />}</Field>
          </div>
          <div className="mt-4"><p className="mb-1.5 text-sm font-medium">Variables found</p>{found.length ? <div className="flex flex-wrap gap-1.5">{found.map((v) => <Badge key={v} variant="default" className="tabular">{`{{${v}}}`}</Badge>)}</div> : <p className="text-support text-text-secondary">None yet.</p>}</div>
          <Alert variant="info" className="mt-4">Publishing is only a sample here. No model is called and no template is stored.</Alert>
          <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            <Button variant="outline" onClick={() => toast.success('Draft saved', 'Sample screen: nothing was stored')}>Save draft</Button>
            <Button onClick={() => { set({ status: 'Published' }); toast.success('Template published', 'Sample screen: nothing was stored'); }}>Publish</Button>
          </div>
        </Card>
      </div>
    </Page>
  );
}
