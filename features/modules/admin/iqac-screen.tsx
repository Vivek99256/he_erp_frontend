'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { ErrorState } from '@/components/ui/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loading } from '@/features/finance/deposit/common';
import { useLive } from '@/hooks/use-live';
import { fetchIqac, saveIqacA1, saveIqacA2, saveIqacA3, type Iqac } from '@/services/admin-naac';
import { toast } from '@/stores/toast-store';
import { saveFailed, TEXTAREA, type Errors } from './common';
import { HtmlEditor } from './html-editor';

type Kind = 'text' | 'choice' | 'number' | 'phone' | 'date' | 'html' | 'long';
interface Item { key: string; label: string; kind?: Kind; file?: string; wide?: boolean; helper?: string; max?: number }

const GROUPS: { title: string; items: Item[] }[] = [
  { title: '1. The institution', items: [
    { key: 'institute_name', label: 'Name of the institution' }, { key: 'institute_head_name', label: 'Head of the institution' }, { key: 'designation', label: 'Designation' },
    { key: 'institute_func_campus', label: 'Does the institution function from its own campus?', kind: 'choice' },
    { key: 'princ_phno', label: 'Principal: phone no.', kind: 'phone' }, { key: 'princ_alternate_phno', label: 'Principal: alternate phone no.', kind: 'phone' },
    { key: 'princ_mobile', label: 'Principal: mobile no.', kind: 'phone' }, { key: 'princ_reg_email', label: 'Principal: registered e-mail' },
    { key: 'address', label: 'Address', wide: true, max: 500 }, { key: 'city_town', label: 'City / town', max: 255 }, { key: 'state_ut', label: 'State / UT', max: 255 }, { key: 'pin_code', label: 'PIN code', kind: 'number', max: 6 },
  ] },
  { title: '2. Institutional status', items: [
    { key: 'confirm_autonomous_date', label: 'Autonomy conferred on', kind: 'date' }, { key: 'type_institute', label: 'Type of institution', kind: 'choice' },
    { key: 'location', label: 'Location', kind: 'choice' }, { key: 'financial_status', label: 'Financial status', kind: 'choice' },
    { key: 'IQAC_director_name', label: 'IQAC co-ordinator / director' }, { key: 'phone_no', label: 'IQAC phone no.', kind: 'phone' },
    { key: 'mobile_no', label: 'IQAC mobile no.', kind: 'phone' }, { key: 'IQAC_email', label: 'IQAC e-mail' },
  ] },
  { title: '3 to 6. Website, calendar, accreditation', items: [
    { key: 'web_add_link_AQAR', label: 'Web link of the AQAR (previous year)', wide: true, max: 500 },
    { key: 'academic_calendar', label: 'Academic calendar prepared during the year?', kind: 'choice' }, { key: 'institute_weblink', label: 'If yes, its link on the institutional website', max: 500 },
    { key: 'IQAC_establish_date', label: 'IQAC established on', kind: 'date' },
    { key: 'accrediation_details', label: 'Accreditation details', kind: 'html', wide: true },
  ] },
  { title: '7 to 9. Quality assurance and IQAC', items: [
    { key: 'institute_assurance', label: 'Internal quality assurance system', kind: 'html', wide: true, file: 'assurance_file' },
    { key: 'special_conferred_status', label: 'Special status conferred by Central / State Government (UGC, CSIR, DST, DBT, ICMR, TEQIP, World Bank, CPE of UGC etc.)', kind: 'html', wide: true, file: 'conferred_status_file' },
    { key: 'IQAC_composition', label: 'IQAC composed as per the latest NAAC guidelines?', kind: 'choice', file: 'composition_file', helper: 'Attach the latest notification of formation of IQAC.' },
  ] },
  { title: '10 to 13. Meetings, funding, contributions', items: [
    { key: 'no_IQAC_meeting', label: 'IQAC meetings held during the year', kind: 'number', max: 4 },
    { key: 'minutes_IQAC_meeting', label: 'Minutes and compliance uploaded on the website?', kind: 'choice', file: 'uploaded_minutes', helper: 'Attach the minutes and action taken report.' },
    { key: 'IQAC_recive_fund', label: 'Did IQAC receive funding during the year?', kind: 'choice' }, { key: 'fund_amt', label: 'If yes, the amount', kind: 'number', max: 10 }, { key: 'fund_year', label: 'Year of funding', kind: 'number', max: 4 },
    { key: 'IQAC_significant_contribution', label: 'Significant contributions of IQAC this year (up to five points)', kind: 'html', wide: true, file: 'contribution_file' },
    { key: 'action_chalked_out', label: 'Plan of action for quality enhancement and the outcome achieved', kind: 'html', wide: true, file: 'action_chalked_out_file' },
  ] },
  { title: '14 to 17. Statutory body, AISHE, information system', items: [
    { key: 'AQAR_placed_statutory', label: 'Was the AQAR placed before a statutory body?', kind: 'choice' }, { key: 'statutory_name', label: 'Statutory body name' }, { key: 'statutory_date', label: 'Statutory body date', kind: 'date' },
    { key: 'NAAC_or_other', label: 'Did NAAC or another accrediting body visit or interact with IQAC?', kind: 'choice' },
    { key: 'submitted_AISHE', label: 'Institutional data submitted to AISHE?', kind: 'choice' }, { key: 'year_submission', label: 'Year of submission', kind: 'number', max: 4 }, { key: 'date_submission', label: 'Date of submission', kind: 'date' },
    { key: 'management_info', label: 'Does the institution have a Management Information System?', kind: 'choice' },
    { key: 'brief_desc', label: 'If yes, brief description and modules in use', kind: 'long', wide: true, max: 600 },
  ] },
];

const MAX = 8 * 1048576;
const base64 = (file: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
  r.onerror = () => reject(new Error('The file could not be read'));
  r.readAsDataURL(file);
});

/** IQAC: the institution's data (part A1), the NEP questions (A2) and the yearly figures (A3). */
export function IqacScreen() {
  const { ready, institute_id } = useLive();
  const q = useQuery({ queryKey: ['live', 'iqac', institute_id], queryFn: fetchIqac, enabled: ready, staleTime: 0, gcTime: 0, retry: false, refetchOnWindowFocus: false });
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  return (
    <Tabs key={String(institute_id)} defaultValue="a1">
      <TabsList aria-label="IQAC parts">
        <TabsTrigger value="a1">Part A1: institution</TabsTrigger>
        <TabsTrigger value="a2">Part A2: NEP</TabsTrigger>
        <TabsTrigger value="a3">Part A3: figures</TabsTrigger>
      </TabsList>
      <TabsContent value="a1"><PartA1 data={q.data} /></TabsContent>
      <TabsContent value="a2"><PartA2 data={q.data} /></TabsContent>
      <TabsContent value="a3"><PartA3 data={q.data} /></TabsContent>
    </Tabs>
  );
}

function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ['live', 'iqac'] });
}

function PartA1({ data }: { data: Iqac }) {
  const refresh = useRefresh();
  const [v, setV] = React.useState(data.a1);
  const [picked, setPicked] = React.useState<Record<string, File | 'remove'>>({});
  const [errors, setErrors] = React.useState<Errors>({});
  const [saving, setSaving] = React.useState(false);
  const set = (k: string, x: string) => setV((s) => ({ ...s, [k]: x }));
  const changed = Object.keys(v).filter((k) => v[k] !== data.a1[k]);
  const dirty = changed.length > 0 || Object.keys(picked).length > 0;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Errors = {};
    Object.entries(picked).forEach(([k, f]) => { if (f !== 'remove' && f.size > MAX) bad[k] = 'The file is larger than 8 MB.'; });
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      const files: Record<string, { file_name: string; content: string } | null> = {};
      for (const [k, f] of Object.entries(picked)) files[k] = f === 'remove' ? null : { file_name: f.name, content: await base64(f) };
      const body: Record<string, unknown> = Object.fromEntries(changed.map((k) => [k, v[k]]));
      if (Object.keys(files).length) body.files = files;
      toast.success('Saved', (await saveIqacA1(body)).message);
      setPicked({});
      refresh();
    } catch (err) { saveFailed(err, setErrors); } finally { setSaving(false); }
  };

  const control = (item: Item) => (
    <Field label={item.label} error={errors[item.key]} helper={item.helper}>
      {(a) => {
        const value = v[item.key] ?? '';
        if (item.kind === 'choice') {
          const options = (data.choices[item.key] ?? []).map((o) => ({ value: o, label: o }));
          // old values outside the list stay visible until changed
          if (value && !options.some((o) => o.value === value)) options.push({ value, label: value });
          return <Select {...a} value={value} onValueChange={(x) => set(item.key, x)} placeholder="Choose" options={options} />;
        }
        if (item.kind === 'date') return <DatePicker id={a.id} value={value} onValueChange={(x) => set(item.key, x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />;
        if (item.kind === 'long') return <textarea {...a} rows={4} maxLength={item.max} className={TEXTAREA} value={value} onChange={(e) => set(item.key, e.target.value)} />;
        const numeric = item.kind === 'number' || item.kind === 'phone';
        return <Input {...a} inputMode={numeric ? 'numeric' : undefined} maxLength={item.kind === 'phone' ? 10 : item.max ?? 500} value={value} onChange={(e) => set(item.key, numeric ? e.target.value.replace(/\D/g, '') : e.target.value)} />;
      }}
    </Field>
  );

  return (
    <form onSubmit={save} className="space-y-4">
      {GROUPS.map((g) => (
        <Card key={g.title} className="space-y-3 p-4">
          <h3 className="text-sm font-semibold text-navy">{g.title}</h3>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {g.items.map((item) => (
              <div key={item.key} className={item.wide ? 'space-y-2 md:col-span-2 xl:col-span-3' : 'space-y-2'}>
                {item.kind === 'html' ? (
                  <div className="space-y-1.5">
                    <p className="text-sm font-medium text-foreground">{item.label}</p>
                    <HtmlEditor label={item.label} value={v[item.key] ?? ''} onChange={(x) => set(item.key, x)} />
                    {errors[item.key] && <p role="alert" className="text-support text-danger-fg">{errors[item.key]}</p>}
                  </div>
                ) : control(item)}
                {item.file && <FilePick name={item.file} stored={data.files[item.file]} picked={picked[item.file]} error={errors[item.file]}
                  onPick={(f) => setPicked((p) => { const n = { ...p }; if (f) n[item.file!] = f; else delete n[item.file!]; return n; })} />}
              </div>
            ))}
          </div>
        </Card>
      ))}
      <div className="sticky bottom-0 flex justify-end border-t border-border bg-background py-3"><Button type="submit" loading={saving} disabled={!dirty}>Save part A1</Button></div>
    </form>
  );
}

function FilePick({ name, stored, picked, error, onPick }: { name: string; stored: { name: string; url: string | null } | null; picked?: File | 'remove'; error?: string; onPick: (f: File | 'remove' | null) => void }) {
  return (
    <div className="space-y-1">
      <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png" aria-label={`Attachment: ${name.replace(/_/g, ' ')}`} key={picked && picked !== 'remove' ? 'picked' : 'empty'}
        ref={(el) => { if (el && picked && picked !== 'remove') { const t = new DataTransfer(); t.items.add(picked); el.files = t.files; } }}
        onChange={(e) => onPick(e.target.files?.[0] ?? null)}
        className="block w-full text-sm file:mr-3 file:rounded-control file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-sm file:text-foreground" />
      {error && <p role="alert" className="text-support text-danger-fg">{error}</p>}
      {stored && picked !== 'remove' && (
        <p className="flex flex-wrap items-center gap-2 text-support text-text-secondary">
          {stored.url && <a href={stored.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-primary hover:underline"><ExternalLink className="size-3.5" />View stored file</a>}
          <Button type="button" size="sm" variant="ghost" onClick={() => onPick('remove')}><X className="size-3.5" />Remove</Button>
        </p>
      )}
      {picked === 'remove' && <p className="text-support text-danger-fg">The stored file will be removed when you save. <button type="button" className="underline" onClick={() => onPick(null)}>Keep it</button></p>}
    </div>
  );
}

function PartA2({ data }: { data: Iqac }) {
  const refresh = useRefresh();
  const start = () => Object.fromEntries(data.a2.map((s) => [s.key, { head: s.head, sub_head: s.sub_head, data: s.data }]));
  const [v, setV] = React.useState(start);
  const [errors, setErrors] = React.useState<Errors>({});
  const [saving, setSaving] = React.useState(false);
  const set = (key: string, patch: Partial<{ head: string; sub_head: string; data: string }>) => setV((s) => ({ ...s, [key]: { ...s[key], ...patch } }));
  const changed = data.a2.filter((s) => v[s.key].head !== s.head || v[s.key].sub_head !== s.sub_head || v[s.key].data !== s.data);
  const options = (list: string[], current: string) => {
    const all = current && !list.includes(current) ? [...list, current] : list;
    return all.map((o) => ({ value: o, label: o.length > 120 ? `${o.slice(0, 117)}…` : o }));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try { toast.success('Saved', (await saveIqacA2(Object.fromEntries(changed.map((s) => [s.key, v[s.key]])))).message); refresh(); } catch (err) { saveFailed(err, setErrors); } finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      {data.a2.map((s) => (
        <Card key={s.key} className="space-y-3 p-4">
          <h3 className="text-sm font-semibold text-navy">{s.title}</h3>
          <Field label="Question" error={errors[`${s.key}.head`]}>{(a) => <Select {...a} value={v[s.key].head} onValueChange={(x) => set(s.key, { head: x })} placeholder="Choose the question answered" options={options(s.questions, v[s.key].head)} />}</Field>
          {v[s.key].head && <p className="text-sm text-text-secondary">{v[s.key].head}</p>}
          {s.sub.length > 0 && <Field label="Effort / area" error={errors[`${s.key}.sub_head`]}>{(a) => <Select {...a} value={v[s.key].sub_head} onValueChange={(x) => set(s.key, { sub_head: x })} placeholder="Choose if the question asks for it" options={options(s.sub, v[s.key].sub_head)} />}</Field>}
          <Field label="Answer" error={errors[`${s.key}.data`]}>{(a) => <textarea {...a} rows={4} className={TEXTAREA} value={v[s.key].data} onChange={(e) => set(s.key, { data: e.target.value })} />}</Field>
        </Card>
      ))}
      <div className="sticky bottom-0 flex justify-end border-t border-border bg-background py-3"><Button type="submit" loading={saving} disabled={!changed.length}>Save part A2</Button></div>
    </form>
  );
}

function PartA3({ data }: { data: Iqac }) {
  const refresh = useRefresh();
  const [v, setV] = React.useState(() => Object.fromEntries(data.a3.map((f) => [f.key, { year: f.year, number: f.number }])));
  const [errors, setErrors] = React.useState<Errors>({});
  const [saving, setSaving] = React.useState(false);
  const set = (key: string, patch: Partial<{ year: string; number: string }>) => setV((s) => ({ ...s, [key]: { ...s[key], ...patch } }));
  const changed = data.a3.filter((f) => v[f.key].year !== f.year || v[f.key].number !== f.number);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try { toast.success('Saved', (await saveIqacA3(Object.fromEntries(changed.map((f) => [f.key, v[f.key]])))).message); refresh(); } catch (err) { saveFailed(err, setErrors); } finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      <Card className="divide-y divide-border">
        {data.a3.map((f) => (
          <fieldset key={f.key} className="grid items-start gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_10rem_10rem]">
            <legend className="sr-only">{f.label}</legend>
            <p className="text-sm font-medium sm:pt-7">{f.label}</p>
            {f.yearly ? <Field label="Year" error={errors[`${f.key}.year`]}>{(a) => <Input {...a} maxLength={20} value={v[f.key].year} onChange={(e) => set(f.key, { year: e.target.value })} />}</Field> : <span className="hidden sm:block" />}
            <Field label="Number" error={errors[`${f.key}.number`]}>{(a) => <Input {...a} inputMode="decimal" maxLength={15} value={v[f.key].number} onChange={(e) => set(f.key, { number: e.target.value.replace(/[^\d.]/g, '') })} />}</Field>
          </fieldset>
        ))}
      </Card>
      <div className="flex justify-end"><Button type="submit" loading={saving} disabled={!changed.length}>Save part A3</Button></div>
    </form>
  );
}
