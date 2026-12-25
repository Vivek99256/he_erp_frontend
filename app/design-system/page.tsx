'use client';
import * as React from 'react';
import { Bell, Download, Inbox, Plus, Search, Trash2, Users, Wallet, GraduationCap } from 'lucide-react';
import { Section, DocBlock } from '@/components/shared/doc-block';
import { colorTokens, statusTextTokens, spacingScale, radiusTokens, shadowTokens, iconSizes } from '@/config/design-tokens';
import { Button } from '@/components/ui/button';
import { Input, NumberInput, PasswordInput, SearchInput, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Combobox, MultiSelect } from '@/components/ui/combobox';
import { DatePicker, DateRangePicker, TimePicker, type DateRange } from '@/components/ui/pickers';
import { Checkbox, OptionLabel, RadioGroup, RadioGroupItem, Switch } from '@/components/ui/checkbox';
import { FileUpload } from '@/components/ui/file-upload';
import { OtpInput } from '@/components/ui/otp-input';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Timeline } from '@/components/ui/timeline';
import { Calendar } from '@/components/ui/calendar';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState, SuccessState } from '@/components/ui/states';
import { ConfirmDialog, Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Tooltip } from '@/components/ui/tooltip';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { KpiCard } from '@/components/cards/kpi-card';
import { AnalyticsCard, MetricCard, ProfileCard } from '@/components/cards/cards';
import { AreaTrend, Donut, GroupedBars } from '@/components/charts/charts';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { studentColumns } from '@/features/students/student-directory';
import { OverflowNav } from '@/components/navigation/overflow-nav';
import { FormLayout, FormSection, FormField, FormActions, FormModal } from '@/components/forms/form-kit';
import { menuConfig } from '@/config/navigation';
import { enrollmentTrend, feeCollection, feeSplit, sparkline, students } from '@/lib/mock/data';
import { toast } from '@/stores/toast-store';
import { useForm } from 'react-hook-form';
import { cn } from '@/lib/utils';
import { Rows3 } from 'lucide-react';

const opts = ['Computer Science', 'Mechanical', 'Electronics', 'Civil'].map((v) => ({ value: v, label: v }));
const typeScale = [['Page heading', 'text-page', '28-32 / 700', 'Student Directory'], ['Section heading', 'text-section', '20-24 / 600', 'Attendance analytics'], ['Card heading', 'text-card-title', '16-18 / 600', 'Fee collection'], ['KPI value', 'text-kpi tabular', '30-36 / 700', '4,730'], ['Navigation', 'text-nav', '13-14 / 600', 'Academics'], ['Body', 'text-base font-normal', '14-16 / 400', 'Body copy for descriptions and tables.'], ['Form label', 'text-sm font-medium', '14 / 500', 'Department'], ['Supporting', 'text-support', '12-13 / 400', 'Last updated 2 hours ago']];

export default function DesignSystemPage() {
  const [dialog, setDialog] = React.useState(false); const [confirm, setConfirm] = React.useState(false); const [modalForm, setModalForm] = React.useState(false);
  const [sel, setSel] = React.useState('Computer Science'); const [multi, setMulti] = React.useState<string[]>(['Mechanical']); const [date, setDate] = React.useState('2026-12-15'); const [range, setRange] = React.useState<DateRange>({}); const [time, setTime] = React.useState('09:30');
  const [num, setNum] = React.useState<number | undefined>(3); const [otp, setOtp] = React.useState(''); const [files, setFiles] = React.useState<File[]>([]); const [loadingBtn, setLoadingBtn] = React.useState(false);
  const [q, setQ] = React.useState(''); const [w, setW] = React.useState(768); const [density, setDensity] = React.useState<'comfortable' | 'compact'>('comfortable');
  const l1 = menuConfig.filter((i) => i.level === 1); const l2 = menuConfig.filter((i) => i.parentId === 'academics'); const l3 = menuConfig.filter((i) => i.parentId === 'academics.students');
  const demo = useForm<{ name: string }>({ defaultValues: { name: '' } });

  return (
    <>
      <div><p className="text-support font-semibold uppercase tracking-widest text-primary">Design system</p><h1 className="text-page text-navy">Premium College ERP</h1><p className="mt-1 max-w-3xl text-subtle">Single reference for tokens, components and patterns. Every preview below is the real component from <code className="rounded bg-primary-soft px-1 text-primary">components/</code>; colours come from <code className="rounded bg-primary-soft px-1 text-primary">config/design-tokens.ts</code>.</p></div>

      <Section id="colors" title="Colour tokens" description="Defined once in design-tokens.ts, injected as CSS variables, exposed as semantic Tailwind classes. Light mode only.">
        <DocBlock title="Palette" usage="Use semantic classes only. Never hardcode hex values in components." code={`// tailwind class        -> CSS variable\n<div className="bg-primary text-primary-foreground" />   // --primary\n<p className="text-text-secondary" />                    // --text-secondary\n<span className="bg-success/10 text-success-fg" />       // tint + AA-safe text`}
          preview={<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{colorTokens.map((c) => <div key={c.cssVar} className="overflow-hidden rounded-card border border-border bg-surface"><div className="h-14 border-b border-border" style={{ background: `rgb(var(--${c.cssVar}))` }} /><div className="p-2.5"><p className="text-sm font-semibold">{c.name}</p><p className="tabular text-support text-text-secondary">{c.hex}</p><p className="text-[0.6875rem] text-text-secondary">{c.usage}</p><code className="text-[0.6875rem] text-primary">{c.tailwind}</code></div></div>)}</div>}>
          <p className="mb-2 font-medium text-foreground">Status text shades (accessibility)</p><p className="mb-3">The mandated Success, Warning, Danger and Info colours are below 4.5:1 as small text on white. Status text therefore uses these darker steps; the mandated colours remain the fills, icons and tints.</p>
          <div className="flex flex-wrap gap-3">{statusTextTokens.map((c) => <span key={c.cssVar} className="flex items-center gap-2 rounded-control border border-border bg-surface px-2.5 py-1.5"><span className="size-4 rounded" style={{ background: `rgb(var(--${c.cssVar}))` }} />{c.name} <span className="tabular text-support">{c.hex}</span></span>)}</div>
        </DocBlock>
      </Section>

      <Section id="typography" title="Typography" description="Inter (primary) via next/font; Plus Jakarta Sans for display headings. KPI values use tabular numerals.">
        <DocBlock title="Type scale" usage="Use the named Tailwind sizes; do not set ad-hoc font sizes." code={`<h1 className="text-page text-navy">Student Directory</h1>\n<p className="text-kpi tabular">4,730</p>\n<span className="text-support text-text-secondary">Updated 2h ago</span>`}
          preview={<div className="divide-y divide-border rounded-card border border-border bg-surface">{typeScale.map(([n, cls, spec, sample]) => <div key={n} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3"><span className={cn(cls, 'text-navy')}>{sample}</span><span className="text-support text-subtle">{n} - {spec}</span></div>)}</div>} />
      </Section>

      <Section id="spacing" title="Spacing, radius and shadow">
        <DocBlock title="4px spacing scale" usage="Use Tailwind spacing utilities that map to the scale: 1, 2, 3, 4, 5, 6, 8, 10, 12, 16." code={`<div className="p-4 gap-6" />  // 16px padding, 24px gap`}
          preview={<div className="flex flex-wrap items-end gap-4">{spacingScale.map((s) => <div key={s} className="text-center"><div className="rounded bg-primary" style={{ width: s, height: s }} /><p className="mt-1 tabular text-support">{s}</p></div>)}</div>} />
        <div id="radius" className="scroll-mt-28"><DocBlock title="Border radius" usage="Inputs, buttons and nav tabs 8px; cards 16px; dialogs 20px; badges full." code={`<div className="rounded-card" />   // 16px\n<button className="rounded-control" /> // 8px`}
          preview={<div className="flex flex-wrap gap-4">{radiusTokens.map((r) => <div key={r.name} className={cn('flex h-20 w-36 flex-col items-center justify-center border border-primary/30 bg-primary-soft text-center', r.cls)}><span className="text-sm font-semibold text-primary">{r.value}</span><span className="text-support text-foreground">{r.name}</span></div>)}</div>} /></div>
        <div id="shadows" className="scroll-mt-28"><DocBlock title="Elevation" usage="Subtle layered shadows only: resting card, raised on hover, overlay for floating UI." code={`<div className="shadow-card hover:shadow-raised" />`}
          preview={<div className="flex flex-wrap gap-6">{shadowTokens.map((s) => <div key={s.name} className={cn('flex h-20 w-44 flex-col items-center justify-center rounded-card bg-surface text-center', s.cls)}><span className="text-sm font-semibold">{s.name}</span><span className="text-support text-subtle">{s.usage}</span></div>)}</div>} /></div>
      </Section>

      <Section id="icons" title="Icons" description="Lucide React. Navigation 18px, buttons 16px, cards 20-24px, empty states 40-48px.">
        <DocBlock title="Icon sizes" usage="Pair icons with text; decorative icons carry aria-hidden." code={`import { Users } from 'lucide-react';\n<Users size={18} aria-hidden />`}
          preview={<div className="flex flex-wrap items-end gap-8">{Object.entries(iconSizes).map(([k, v]) => <div key={k} className="text-center"><Users size={v} className="mx-auto text-primary" aria-hidden /><p className="mt-1 text-support text-subtle">{k} - {v}px</p></div>)}</div>} />
      </Section>

      <Section id="buttons" title="Buttons">
        <DocBlock title="Variants, sizes and states" usage="One primary action per view. Destructive only for irreversible actions." code={`<Button variant="primary" loading={saving}>Save</Button>\n<Button variant="outline"><Download />Export</Button>\n<Button variant="ghost" size="icon" aria-label="Search"><Search /></Button>`}
          preview={<div className="space-y-4"><div className="flex flex-wrap items-center gap-3"><Button>Primary</Button><Button variant="secondary">Secondary</Button><Button variant="outline">Outline</Button><Button variant="ghost">Ghost</Button><Button variant="destructive"><Trash2 />Destructive</Button><Button variant="outline" size="icon" aria-label="Notifications"><Bell /></Button></div>
            <div className="flex flex-wrap items-center gap-3"><Button loading={loadingBtn} onClick={() => { setLoadingBtn(true); setTimeout(() => setLoadingBtn(false), 1500); }}>Click to load</Button><Button disabled>Disabled</Button><Button size="sm">Small</Button><Button size="lg">Large</Button></div></div>} />
      </Section>

      <Section id="forms" title="Form controls" description="All controls support label, helper, error, required, disabled and focus indicators through <Field>.">
        <DocBlock title="Inputs" usage="Wrap every control in <Field> (or <FormField> with React Hook Form)." code={`<Field label="Email" required error={errors.email?.message}>\n  {(a) => <Input {...a} type="email" />}\n</Field>`}
          preview={<div className="group/form grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-density={density}>
            <Field label="Text input" required helper="Helper text appears here.">{(a) => <Input {...a} placeholder="Type here" />}</Field>
            <Field label="With error" error="This field is required">{(a) => <Input {...a} defaultValue="bad value" />}</Field>
            <Field label="Disabled" disabled>{(a) => <Input {...a} value="Read only" readOnly />}</Field>
            <Field label="Loading">{(a) => <Input {...a} loading defaultValue="Checking..." />}</Field>
            <Field label="Number input">{(a) => <NumberInput {...a} value={num} onValueChange={setNum} min={0} max={10} />}</Field>
            <Field label="Password">{(a) => <PasswordInput {...a} defaultValue="secret123" />}</Field>
            <Field label="Search">{(a) => <SearchInput {...a} value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder="Search students" />}</Field>
            <Field label="Textarea" className="md:col-span-2 xl:col-span-2">{(a) => <Textarea {...a} placeholder="Notes" />}</Field>
            <Field label="Single select">{(a) => <Select {...a} value={sel} onValueChange={setSel} options={opts} />}</Field>
            <Field label="Searchable combobox">{(a) => <Combobox {...a} value={sel} onValueChange={setSel} options={opts} />}</Field>
            <Field label="Multi-select">{(a) => <MultiSelect {...a} value={multi} onValueChange={setMulti} options={opts} />}</Field>
            <Field label="Date picker">{(a) => <DatePicker {...a} value={date} onValueChange={setDate} />}</Field>
            <Field label="Date range">{(a) => <DateRangePicker {...a} value={range} onValueChange={setRange} />}</Field>
            <Field label="Time picker">{(a) => <TimePicker {...a} value={time} onValueChange={setTime} />}</Field>
            <Field label="OTP input">{(a) => <OtpInput id={a.id} value={otp} onChange={setOtp} />}</Field>
            <Field label="File upload" className="md:col-span-2">{(a) => <FileUpload {...a} multiple files={files} onFilesChange={setFiles} onError={(m) => toast.error('Rejected', m)} />}</Field>
            <div className="space-y-3"><div className="flex items-center gap-2"><Checkbox id="c1" defaultChecked /><OptionLabel id="c1">Checkbox</OptionLabel></div><div className="flex items-center gap-2"><Switch id="s1" defaultChecked /><OptionLabel id="s1">Switch</OptionLabel></div>
              <RadioGroup defaultValue="a" className="space-y-2">{['a', 'b'].map((v) => <div key={v} className="flex items-center gap-2"><RadioGroupItem id={`r${v}`} value={v} /><OptionLabel id={`r${v}`}>Radio option {v.toUpperCase()}</OptionLabel></div>)}</RadioGroup></div>
          </div>}>
          <div className="flex items-center gap-3"><span className="font-medium text-foreground">Density</span><Button size="sm" variant={density === 'comfortable' ? 'primary' : 'outline'} onClick={() => setDensity('comfortable')}>Comfortable</Button><Button size="sm" variant={density === 'compact' ? 'primary' : 'outline'} onClick={() => setDensity('compact')}><Rows3 />Compact</Button><span>Switch to restyle the previews above.</span></div>
        </DocBlock>
        <DocBlock title="Form layouts" usage="FormLayout + FormSection (1-3 columns) + FormActions (sticky footer, Save/Cancel/Reset, unsaved-changes confirmation). FormWizard powers multi-step forms (see Academics > Students > Add Student)." code={`<FormLayout onSubmit={form.handleSubmit(save)}>\n  <FormSection title="Details" columns={2}>\n    <FormField control={form.control} name="name" label="Name" required>\n      {(field, a) => <Input {...field} {...a} />}\n    </FormField>\n  </FormSection>\n  <FormActions sticky dirty={form.formState.isDirty} onCancel={back} onReset={() => form.reset()} />\n</FormLayout>`}
          preview={<div className="rounded-card border border-border bg-surface p-5"><FormLayout onSubmit={demo.handleSubmit(() => toast.success('Saved'))}><FormSection title="Two-column section" description="Single column on mobile."><FormField control={demo.control} name="name" label="Name" required>{(f, a) => <Input {...f} {...a} />}</FormField><Field label="Department">{(a) => <Select {...a} options={opts} />}</Field></FormSection><FormActions dirty={demo.formState.isDirty} onReset={() => demo.reset()} onCancel={() => toast.info('Cancelled')} /></FormLayout>
            <div className="mt-3"><Button variant="outline" onClick={() => setModalForm(true)}>Open modal form</Button></div></div>} />
        <FormModal open={modalForm} onOpenChange={setModalForm} title="Modal form" description="Closing with unsaved input asks for confirmation." dirty={demo.formState.isDirty} onSubmit={demo.handleSubmit(() => { toast.success('Saved'); setModalForm(false); })}><FormSection columns={1}><FormField control={demo.control} name="name" label="Name" required>{(f, a) => <Input {...f} {...a} />}</FormField></FormSection></FormModal>
      </Section>

      <Section id="cards" title="Cards and data display">
        <DocBlock title="KPI card" usage="Title, value, icon, trend, optional sparkline, loading skeleton and optional click action. Fixed height keeps grids aligned." code={`<KpiCard title="Total students" value="4,730" icon={<Users />} trend={6.2} sparkline={data} onClick={open} />`}
          preview={<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><KpiCard title="Total students" value="4,730" icon={<Users />} trend={6.2} description="Enrolled this year" sparkline={sparkline(3)} /><KpiCard title="Fees collected" value={'₹3.2 Cr'} icon={<Wallet />} trend={-2.4} description="vs last month" onClick={() => toast.info('KPI clicked')} /><KpiCard title="Pass %" value="91.2%" icon={<GraduationCap />} description="No trend" /><KpiCard loading title="" value="" icon={null} /></div>} />
        <DocBlock title="Metric, analytics and profile cards" usage="MetricCard for dense counters, AnalyticsCard as the chart/list container, ProfileCard for people." code={`<AnalyticsCard title="Enrollment" description="Monthly"><AreaTrend .../></AnalyticsCard>`}
          preview={<div className="grid gap-4 lg:grid-cols-3"><div className="space-y-3"><MetricCard label="Open applications" value="248" hint="+12 today" /><MetricCard label="Seats filled" value="86%" /></div><ProfileCard name="Aarav Sharma" subtitle="B.Tech CSE - Sem 5" status="Active" email="aarav@eduvanta.edu" meta={[{ label: 'CGPA', value: '8.4' }, { label: 'Attendance', value: '91%' }]} /><AnalyticsCard title="Progress" description="Component examples"><div className="space-y-3"><Progress value={72} label="Syllabus" /><Progress value={45} tone="warning" label="Fees" /><Progress value={92} tone="success" label="Placement" /><div className="flex items-center gap-2"><Avatar name="Dr Rao" /><Avatar name="Ms Nair" size="lg" /><Avatar name="Mr Gupta" size="sm" /></div></div></AnalyticsCard></div>} />
        <DocBlock title="Tabs, accordion, timeline, calendar" usage="Radix primitives with token styling." code={`<Tabs defaultValue="a"><TabsList><TabsTrigger value="a">A</TabsTrigger></TabsList><TabsContent value="a">...</TabsContent></Tabs>`}
          preview={<div className="grid gap-5 lg:grid-cols-4"><Tabs defaultValue="a"><TabsList><TabsTrigger value="a">Overview</TabsTrigger><TabsTrigger value="b">Details</TabsTrigger></TabsList><TabsContent value="a">First panel</TabsContent><TabsContent value="b">Second panel</TabsContent></Tabs>
            <Accordion type="single" collapsible defaultValue="x"><AccordionItem value="x"><AccordionTrigger>Semester 5</AccordionTrigger><AccordionContent>All subjects cleared.</AccordionContent></AccordionItem><AccordionItem value="y"><AccordionTrigger>Semester 4</AccordionTrigger><AccordionContent>SGPA 8.1</AccordionContent></AccordionItem></Accordion>
            <Timeline items={[{ id: 1, title: 'Admission approved', time: '10m', tone: 'success' }, { id: 2, title: 'Fee paid', time: '1h', tone: 'info' }]} /><Calendar selected="2026-12-15" markers={['2026-12-18']} onSelect={() => undefined} /></div>} />
      </Section>

      <Section id="tables" title="Enterprise data table" description="Search, column filters, sort, pagination (client or server), selection + bulk actions, column visibility, sticky header, row menu, CSV/Excel export, print, and loading / empty / error states.">
        <DocBlock title="EnterpriseDataTable" usage="Pass TanStack column definitions and data. Use `server` for server-side pagination." code={`<EnterpriseDataTable<StudentRow>\n  columns={studentColumns}\n  data={rows}\n  selectable\n  filters={[{ id: 'department', label: 'Department', type: 'select', options }]}\n  bulkActions={[{ label: 'Send notice', onClick: (rows) => notify(rows) }]}\n  rowActions={[{ label: 'View', onClick: (row) => open(row) }]}\n  server={{ pageCount, total, onQueryChange }} // optional\n/>`}
          preview={<EnterpriseDataTable data={students.slice(0, 40)} columns={studentColumns} selectable exportName="students" pageSizes={[5, 10]} filters={[{ id: 'department', label: 'Department', type: 'select', options: ['Computer Science', 'Mechanical', 'Electronics', 'Civil', 'Management', 'Sciences'].map((v) => ({ value: v, label: v })) }]} bulkActions={[{ label: 'Send notice', onClick: (r) => toast.success('Queued', `${r.length} rows`) }]} rowActions={[{ label: 'View', onClick: (r) => toast.info(r.name) }]} />} />
        <div className="grid gap-4 lg:grid-cols-3"><EnterpriseDataTable data={[]} columns={studentColumns} loading /><EnterpriseDataTable data={[]} columns={studentColumns} /><EnterpriseDataTable data={[]} columns={studentColumns} error="Server returned 503" onRetry={() => toast.info('Retrying...')} /></div>
        <p className="text-support text-subtle">Left to right: loading skeleton, empty state, error state.</p>
      </Section>

      <Section id="charts" title="Charts" description="Recharts wrappers read colours from CSS variables. Provide a text alternative via the container role=img label.">
        <DocBlock title="AreaTrend, GroupedBars, Donut" usage="Max 6 series; Primary, Sky, Navy first." code={`<AreaTrend data={rows} xKey="month" series={[{ key: 'students', label: 'Enrolled' }]} />\n<GroupedBars stacked data={rows} xKey="month" series={...} />`}
          preview={<div className="grid gap-4 lg:grid-cols-3"><AnalyticsCard title="Area"><AreaTrend data={enrollmentTrend} xKey="month" series={[{ key: 'students', label: 'Enrolled' }, { key: 'target', label: 'Target' }]} height={220} /></AnalyticsCard><AnalyticsCard title="Stacked bars"><GroupedBars stacked data={feeCollection} xKey="month" series={[{ key: 'collected', label: 'Collected' }, { key: 'pending', label: 'Pending' }]} height={220} /></AnalyticsCard><AnalyticsCard title="Donut"><Donut data={feeSplit} /></AnalyticsCard></div>} />
      </Section>

      <Section id="badges" title="Badges and alerts">
        <DocBlock title="Status badge" usage="Always icon + text; colour is never the only signal." code={`<StatusBadge status="Pending" />\n<Badge variant="info">Placement</Badge>`}
          preview={<div className="space-y-4"><div className="flex flex-wrap gap-2">{['Active', 'Pending', 'Inactive', 'Due', 'Scheduled', 'Paid'].map((s) => <StatusBadge key={s} status={s} />)}<Badge>Default</Badge><Badge variant="neutral">Neutral</Badge></div><div className="grid gap-3 md:grid-cols-2"><Alert variant="info" title="Information">Admissions close on 30 June.</Alert><Alert variant="success" title="Success">Receipt generated.</Alert><Alert variant="warning" title="Warning">14 students below 75% attendance.</Alert><Alert variant="danger" title="Error">Payment gateway unreachable.</Alert></div></div>} />
      </Section>

      <Section id="overlays" title="Modals, drawers, toasts and menus">
        <DocBlock title="Overlays" usage="Radix-powered: focus trap, Esc to close, labelled by title/description. Use drawers for secondary detail, modals for focused tasks, ConfirmDialog for destructive confirmation." code={`<Dialog><DialogTrigger asChild><Button>Open</Button></DialogTrigger>\n  <DialogContent title="Title" description="..." kind="drawer" footer={<Button>Save</Button>}>...</DialogContent></Dialog>\ntoast.success('Saved', 'Record updated');`}
          preview={<div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => setDialog(true)}>Modal</Button>
            <Dialog><DialogTrigger asChild><Button variant="outline">Drawer</Button></DialogTrigger><DialogContent kind="drawer" size="md" title="Student details" description="Side drawer for secondary detail." footer={<Button>Save</Button>}><p className="text-sm text-text-secondary">Drawer body content.</p></DialogContent></Dialog>
            <Button variant="outline" onClick={() => setConfirm(true)}>Confirm dialog</Button>
            <Button variant="outline" onClick={() => toast.success('Saved', 'Record updated')}>Success toast</Button><Button variant="outline" onClick={() => toast.error('Failed', 'Try again')}>Error toast</Button>
            <Tooltip content="Helpful tooltip"><Button variant="outline">Tooltip</Button></Tooltip>
            <Popover><PopoverTrigger asChild><Button variant="outline">Popover</Button></PopoverTrigger><PopoverContent className="w-60 text-sm">Popover content.</PopoverContent></Popover>
            <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline">Dropdown</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem><Plus />New</DropdownMenuItem><DropdownMenuItem><Download />Export</DropdownMenuItem><DropdownMenuItem destructive><Trash2 />Delete</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
            <Dialog open={dialog} onOpenChange={setDialog}><DialogContent title="Modal title" description="Modals are for focused tasks." footer={<><Button variant="outline" onClick={() => setDialog(false)}>Cancel</Button><Button onClick={() => setDialog(false)}>Confirm</Button></>}><p className="text-sm text-text-secondary">Body content goes here.</p></DialogContent></Dialog>
            <ConfirmDialog open={confirm} onOpenChange={setConfirm} destructive title="Delete record?" description="This cannot be undone." confirmLabel="Delete" onConfirm={() => { setConfirm(false); toast.success('Deleted'); }} />
          </div>} />
      </Section>

      <Section id="navigation" title="Three-level horizontal navigation" description="No sidebar. Config lives in config/navigation.ts; visibility comes from API permissions. Overflow collapses into a More menu on desktop and scrolls on mobile.">
        <DocBlock title="Level 1 / 2 / 3" usage="Level 1 = underline modules, level 2 = soft tabs, level 3 = pill operations (solid primary when active)." code={`// config/navigation.ts: flat list with parentId, order, icon, href, permission\n{ id: 'academics.students', parentId: 'academics', level: 2, label: 'Students', icon: 'Users', permission: 'students:view', href: '/academics/students/directory' }`}
          preview={<div className="space-y-2 overflow-hidden rounded-card border border-border bg-surface"><div className="border-b border-border px-3"><OverflowNav variant="l1" label="Modules (example)" items={l1} activeId="academics" /></div><div className="border-b border-border px-4 py-1.5"><OverflowNav variant="l2" label="Submenus (example)" items={l2} activeId="academics.students" /></div><div className="bg-background px-4 py-1.5"><OverflowNav variant="l3" label="Operations (example)" items={l3} activeId="academics.students.directory" /></div></div>}>
          <ul className="list-inside list-disc space-y-1"><li>Active state derives from the URL; browser back/forward work.</li><li>Left/Right/Home/End move focus; Ctrl+K opens global menu search.</li><li>Each module remembers its last visited operation (persisted).</li><li>Frontend visibility is UX only. The backend must authorize every operation.</li></ul>
        </DocBlock>
      </Section>

      <Section id="states" title="Loading, empty, error and success states">
        <DocBlock title="State components" usage="Use the shared components instead of ad-hoc messages." code={`<EmptyState title="No students" description="..." action={<Button>Add</Button>} />\n<ErrorState onRetry={refetch} />\n<Skeleton className="h-8 w-40" />`}
          preview={<div className="grid gap-4 md:grid-cols-3"><div className="rounded-card border border-border bg-surface"><EmptyState title="No students yet" description="Add your first student to get started." action={<Button size="sm"><Plus />Add student</Button>} /></div><div className="rounded-card border border-border bg-surface"><ErrorState onRetry={() => toast.info('Retrying...')} /></div><div className="rounded-card border border-border bg-surface"><SuccessState title="Admission complete" description="Confirmation sent." /></div><div className="space-y-2 rounded-card border border-border bg-surface p-4 md:col-span-3"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-4 w-2/3" /><Skeleton className="h-24 w-full" /></div></div>} />
        <DocBlock title="Pagination" usage="Page size selector, first/prev/next/last, live region for range." code={`<Pagination page={0} pageCount={9} pageSize={10} total={86} onPageChange={set} />`} preview={<div className="rounded-card border border-border bg-surface"><Pagination page={2} pageCount={9} pageSize={10} total={86} onPageChange={() => undefined} onPageSizeChange={() => undefined} /></div>} />
      </Section>

      <Section id="responsive" title="Responsive previews" description="The real ERP shell inside an iframe at each breakpoint. Navigation rows adapt without a sidebar.">
        <DocBlock title="Breakpoint preview" usage="Mobile 320, tablet 768, desktop 1024, large 1440." code={`// tailwind breakpoints: sm 640, md 768, lg 1024, xl 1280, 2xl 1536`}
          preview={<div><div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Preview width">{[320, 768, 1024, 1440].map((x) => <Button key={x} size="sm" variant={w === x ? 'primary' : 'outline'} aria-pressed={w === x} onClick={() => setW(x)}>{x}px</Button>)}</div><div className="overflow-auto rounded-card border border-border bg-surface"><iframe title={`ERP at ${w}px`} src="/overview/dashboard/executive" style={{ width: w, height: 640, border: 0 }} /></div></div>} />
      </Section>
      <p className="pb-8 text-center text-support text-subtle"><Inbox className="mr-1 inline size-3.5" aria-hidden /><Search className="mr-1 inline size-3.5" aria-hidden />All sample data is mock data.</p>
    </>
  );
}
