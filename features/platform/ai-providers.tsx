'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Brain, Cloud, Cpu, Plug, Sparkles } from 'lucide-react';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Alert } from '@/components/ui/alert';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { CustomProps } from '@/features/engine/types';
import { toast } from '@/stores/toast-store';
import { IconTile, Meta, Page, SecretField } from './shared';

interface Provider { id: string; name: string; icon: typeof Brain; status: string; model: string; hint: string; note: string; baseUrl?: string }
const PROVIDERS: Provider[] = [
  { id: 'anthropic', name: 'Anthropic', icon: Brain, status: 'Connected', model: 'Claude Sonnet', hint: 'sk-••••••••a41f', note: 'Long documents and careful reasoning.' },
  { id: 'gemini', name: 'Google Gemini', icon: Sparkles, status: 'Not connected', model: 'Gemini Flash', hint: 'Not set', note: 'Fast, low-cost replies for simple lookups.' },
  { id: 'openrouter', name: 'OpenRouter', icon: Cloud, status: 'Connected', model: 'Router default', hint: 'sk-••••••••7c20', note: 'One key for many hosted models.' },
  { id: 'local', name: 'Self-hosted (Ollama)', icon: Cpu, status: 'Not connected', model: 'Not set', hint: 'Not set', note: 'Keeps data on campus servers.', baseUrl: 'http://localhost:11434' },
];

export function AiProvidersScreen({ label }: CustomProps) {
  const [testing, setTesting] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<Record<string, string>>({});
  const test = async (p: Provider) => {
    setTesting(p.id); await new Promise((r) => setTimeout(r, 1000)); setTesting(null);
    setResult((s) => ({ ...s, [p.id]: p.status === 'Connected' ? 'Test passed (sample result)' : 'Add a key first' }));
    toast.info(`${p.name} test finished`, 'Sample screen: no request was sent');
  };
  return (
    <Page title={label} description="Connect the companies whose models the assistant can use. Keys are write-only.">
      <Alert variant="info" className="mb-4">No AI feature is switched on in this build. These cards show how provider settings would look.</Alert>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {PROVIDERS.map((p) => (
          <Card key={p.id} className="flex flex-col p-5">
            <div className="flex items-start justify-between gap-3"><div className="flex items-center gap-3"><IconTile icon={p.icon} /><div><h3 className="text-card-title text-navy">{p.name}</h3><p className="text-support text-text-secondary">{p.note}</p></div></div><StatusBadge status={p.status} /></div>
            <div className="mt-4 space-y-3">
              {p.baseUrl && <Field label="Base URL">{(a) => <Input {...a} defaultValue={p.baseUrl} />}</Field>}
              <SecretField label="API key" hint={p.hint} />
              <Meta items={[['Default model', p.model], ['Last test', result[p.id] ?? 'Not tested']]} />
            </div>
            <div className="mt-auto flex flex-wrap justify-end gap-2 pt-4">
              <Button variant="outline" size="sm" loading={testing === p.id} onClick={() => test(p)}><Plug />Test connection</Button>
              <Button size="sm" onClick={() => toast.success(`${p.name} settings saved`, 'Sample screen: nothing was stored')}>Save</Button>
            </div>
          </Card>
        ))}
      </div>
    </Page>
  );
}

interface Model { id: string; name: string; provider: string; context: string; input: number; output: number; caps: string[]; status: string }
const MODELS: Model[] = [
  { id: 'm1', name: 'Claude Sonnet', provider: 'Anthropic', context: '200K', input: 3, output: 15, caps: ['Text', 'Vision', 'Tools'], status: 'Active' },
  { id: 'm2', name: 'Claude Haiku', provider: 'Anthropic', context: '200K', input: 1, output: 5, caps: ['Text', 'Tools'], status: 'Active' },
  { id: 'm3', name: 'Gemini Flash', provider: 'Google Gemini', context: '1M', input: 0.3, output: 2.5, caps: ['Text', 'Vision'], status: 'Disabled' },
  { id: 'm4', name: 'Router default', provider: 'OpenRouter', context: '128K', input: 0.5, output: 1.5, caps: ['Text'], status: 'Active' },
];
const OVERRIDES = [
  { module: 'Admissions', task: 'Answer applicant questions', model: 'Claude Haiku' }, { module: 'Finance', task: 'Explain a fee statement', model: 'Claude Sonnet' },
  { module: 'Examinations', task: 'Draft result remarks', model: 'Claude Sonnet' }, { module: 'Front desk', task: 'Summarise parent messages', model: 'default' }, { module: 'Library', task: 'Suggest books', model: 'default' },
];

export function AiModelsScreen({ label }: CustomProps) {
  const [on, setOn] = React.useState<Record<string, boolean>>(() => Object.fromEntries(MODELS.map((m) => [m.id, m.status === 'Active'])));
  const [over, setOver] = React.useState(OVERRIDES.map((o) => o.model));
  const names = MODELS.map((m) => m.name);
  const cols = React.useMemo<ColumnDef<Model, any>[]>(() => [
    { accessorKey: 'name', header: 'Model', cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
    { accessorKey: 'provider', header: 'Provider', filterFn: 'equalsString' },
    { accessorKey: 'context', header: 'Context window', cell: ({ getValue }) => <span className="tabular">{getValue<string>()} tokens</span> },
    { id: 'in', header: 'Input per 1M tokens', accessorFn: (m) => m.input, cell: ({ getValue }) => <span className="tabular">${getValue<number>()}</span> },
    { id: 'out', header: 'Output per 1M tokens', accessorFn: (m) => m.output, cell: ({ getValue }) => <span className="tabular">${getValue<number>()}</span> },
    { accessorKey: 'caps', header: 'Can do', enableSorting: false, cell: ({ getValue }) => <div className="flex flex-wrap gap-1">{getValue<string[]>().map((c) => <Badge key={c} variant="neutral">{c}</Badge>)}</div> },
    { id: 'status', header: 'Status', accessorFn: (m) => (on[m.id] ? 'Active' : 'Disabled'), cell: ({ row }) => <div className="flex items-center gap-2"><Switch checked={on[row.original.id]} aria-label={`Enable ${row.original.name}`} onCheckedChange={(v) => setOn((s) => ({ ...s, [row.original.id]: v }))} /><StatusBadge status={on[row.original.id] ? 'Active' : 'Disabled'} /></div> },
  ], [on]);
  return (
    <Page title={label} description="Which models can be used, what they cost, and which module uses which.">
      <Tabs defaultValue="catalogue">
        <TabsList><TabsTrigger value="catalogue">Catalogue</TabsTrigger><TabsTrigger value="overrides">Module overrides</TabsTrigger></TabsList>
        <TabsContent value="catalogue"><EnterpriseDataTable<Model> columns={cols} data={MODELS} getRowId={(m) => m.id} exportName="ai-models" searchPlaceholder="Search models..." /></TabsContent>
        <TabsContent value="overrides">
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[32.5rem] text-sm">
              <caption className="sr-only">Model used by each module</caption>
              <thead><tr className="border-b border-border text-left text-support text-text-secondary"><th scope="col" className="px-5 py-3 font-medium">Module</th><th scope="col" className="px-3 py-3 font-medium">Task</th><th scope="col" className="px-3 py-3 font-medium">Model</th></tr></thead>
              <tbody>{OVERRIDES.map((o, i) => (
                <tr key={o.module} className="border-b border-border last:border-0">
                  <th scope="row" className="px-5 py-3 text-left font-medium">{o.module}</th><td className="px-3 py-3 text-text-secondary">{o.task}</td>
                  <td className="px-3 py-3"><div className="w-52"><Select aria-label={`Model for ${o.module}`} value={over[i]} onValueChange={(v) => setOver((s) => s.map((x, n) => (n === i ? v : x)))} options={[{ value: 'default', label: 'Use default model' }, ...names.filter((n) => MODELS.find((m) => m.name === n && on[m.id])).map((n) => ({ value: n, label: n }))]} /></div></td>
                </tr>))}</tbody>
            </table>
            <div className="flex justify-end border-t border-border px-5 py-3"><Button onClick={() => toast.success('Overrides saved', 'Sample screen: nothing was stored')}>Save overrides</Button></div>
          </Card>
        </TabsContent>
      </Tabs>
    </Page>
  );
}
